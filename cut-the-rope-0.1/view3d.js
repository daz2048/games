/* The 3D view. The camera maps the z = 0 plane exactly onto the 960x540 playfield, so the
 * 2D top layer and all pointer input line up with what is drawn here. */
import * as THREE from '../minecraft/shared/vendor/three/0.180.0/three.module.js';
import {
  HEIGHT, WIDTH, anchorModel, bellowsModel, bubbleModel, createBison, createCandy, createCord, createKit,
  logModel, mushroomModel, railModel, spiderModel, starModel, switchModel, thornModel, toX, toY,
} from './models3d.js?v=1';
import { createThemes } from './themes3d.js?v=1';

const EYE = { x: 0, y: 70, distance: 1150 };
const NEAR = 200;
const FAR = 5000;
const LOG_COLOURS = ['#4ff0d0', '#ff8ad8', '#ffd24a'];
const QUALITY = [
  { ratio: 2, shadows: true }, { ratio: 1.5, shadows: true }, { ratio: 1, shadows: true },
  { ratio: 1, shadows: false }, { ratio: 0.7, shadows: false },
];

// Off-axis projection: the z = 0 plane always fills the canvas, wherever the eye is.
function placeCamera(camera, eye, shakeX = 0, shakeY = 0) {
  const k = NEAR / eye.distance;
  camera.position.set(eye.x, eye.y, eye.distance);
  camera.updateMatrixWorld(true);
  camera.projectionMatrix.makePerspective(
    (shakeX - WIDTH / 2 - eye.x) * k, (shakeX + WIDTH / 2 - eye.x) * k,
    (shakeY + HEIGHT / 2 - eye.y) * k, (shakeY - HEIGHT / 2 - eye.y) * k, NEAR, FAR,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

export function createView({ canvas, engine, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const sun = new THREE.DirectionalLight('#ffffff', 2.5);
  sun.position.set(-260, 420, 520);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -640, right: 640, top: 420, bottom: -420, near: 100, far: 1700 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.5;
  const rim = new THREE.DirectionalLight('#ffffff', 0.7);
  rim.position.set(320, 240, -400);
  const hemisphere = new THREE.HemisphereLight('#ffffff', '#446633', 1.35);
  scene.add(sun, rim, hemisphere);

  const kit = createKit(THREE);
  const themes = createThemes(kit, { scene, sun, hemisphere });
  let stage = null;
  let shake = 0;
  let quality = 0;
  let frames = 0;
  let slow = 0;
  let warmup = 90;
  let disposed = false;

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[quality].ratio));
    renderer.setSize(box.width, box.height, false);
  }

  // Lower the resolution, then drop shadows, on slow devices. Long gaps come from hidden tabs.
  function measure(dt) {
    if (!dt || dt > 0.25) return;
    if (warmup > 0) { warmup -= 1; return; }
    frames += 1;
    slow += dt;
    if (frames < 90) return;
    if (slow / frames > 0.025 && quality < QUALITY.length - 1) {
      quality += 1;
      sun.castShadow = QUALITY[quality].shadows;
      resize();
      warmup = 45;
    }
    frames = 0;
    slow = 0;
  }

  function clearStage() {
    if (!stage) return;
    scene.remove(stage.root);
    stage.owned.forEach(item => item.dispose());
    stage = null;
  }

  // Builds everything a level needs; per-frame code only moves it.
  function load(level, worldIndex, world) {
    clearStage();
    themes.use(worldIndex);
    const root = new THREE.Group();
    const owned = [];
    const keep = model => {
      if (model.dispose) owned.push(model);
      root.add(model.root || model);
      return model;
    };
    stage = { root, owned, world, keep, stubs: new Map() };
    world.ropes.forEach(rope => { if (rope.pin) keep(railModel(kit, rope.pin.rail)); });
    stage.anchors = world.ropes.map(rope => keep(anchorModel(kit, rope)));
    stage.cords = world.ropes.map(() => keep(createCord(kit)));
    stage.spiders = world.ropes.map(rope => (rope.spider ? keep(spiderModel(kit)) : null));
    stage.stars = world.stars.map(() => keep(starModel(kit)));
    stage.bubbles = world.bubbles.map(() => keep(bubbleModel(kit)));
    stage.carried = keep(bubbleModel(kit));
    stage.bellows = world.bellows.map(item => keep(bellowsModel(kit, item)));
    stage.thorns = world.thorns.map(thorn => keep(thornModel(kit, thorn)));
    world.mushrooms.forEach(shape => keep(mushroomModel(kit, shape)));
    stage.logs = world.logs.flatMap((log, i) => [
      keep(logModel(kit, log.x1, log.y1, LOG_COLOURS[i % 3])),
      keep(logModel(kit, log.x2, log.y2, LOG_COLOURS[i % 3], log.angle)),
    ]);
    stage.switches = world.switches.map(button => keep(switchModel(kit, button)));
    scene.add(root);
    shake = 0;
  }

  function dress(state) {
    if (stage.outfit !== state.outfit.id) {
      if (stage.bison) stage.root.remove(stage.bison.root);
      stage.bison = createBison(kit, state.outfit);
      stage.root.add(stage.bison.root);
      stage.outfit = state.outfit.id;
    }
    if (stage.wrapper !== state.wrapper.id) {
      if (stage.candy) {
        stage.root.remove(stage.candy.root);
        stage.candy.dispose();
        stage.owned.splice(stage.owned.indexOf(stage.candy), 1);
      }
      stage.candy = stage.keep(createCandy(kit, state.wrapper));
      stage.wrapper = state.wrapper.id;
    }
  }

  function syncStubs(stubs) {
    for (const [stub, cord] of stage.stubs) {
      if (stubs.includes(stub)) continue;
      stage.root.remove(cord.root);
      cord.dispose();
      stage.stubs.delete(stub);
      stage.owned.splice(stage.owned.indexOf(cord), 1);
    }
    for (const stub of stubs) {
      if (stub.points.length < 2) continue;
      if (!stage.stubs.has(stub)) stage.stubs.set(stub, stage.keep(createCord(kit, { segments: 12 })));
      stage.stubs.get(stub).shape(stub.points.map(p => [p.x, p.y]), -2, Math.max(0, Math.min(1, stub.life)));
    }
  }

  function render(state, dt) {
    if (disposed || !stage) return;
    measure(dt);
    const { world, time } = state;
    const calm = state.reducedMotion;
    dress(state);

    world.ropes.forEach((rope, i) => {
      const anchor = stage.anchors[i];
      anchor.root.position.set(toX(rope.x), toY(rope.y), 0);
      if (anchor.wheel) anchor.wheel.rotation.z = rope.length / 16;
      if (anchor.halo) {
        anchor.halo.visible = rope.waiting;
        anchor.halo.rotation.z = calm ? 0 : time * 0.4;
      }
      const cord = stage.cords[i];
      cord.root.visible = rope.attached;
      if (rope.attached) cord.shape(engine.ropeShape(world, i, 24), -2);

      const spider = stage.spiders[i];
      if (!spider) return;
      const fall = state.falls.get(i);
      let position = [rope.x, rope.y];
      if (rope.spider.gone) position = fall ? [fall.x, fall.y] : [-200, -200];
      else if (world.state === 'lost' && world.reason === 'spider' && rope.attached) position = [world.candy.x, world.candy.y - 6];
      else if (rope.attached) {
        const points = engine.ropeShape(world, i, 24);
        const along = Math.min(0.999, rope.spider.along / rope.length) * (points.length - 1);
        const k = Math.floor(along);
        position = [points[k][0] + (points[k + 1][0] - points[k][0]) * (along - k), points[k][1] + (points[k + 1][1] - points[k][1]) * (along - k)];
      }
      spider.root.position.set(toX(position[0]), toY(position[1]), 16);
      spider.update(time, rope.spider.along > 0);
    });

    world.stars.forEach((star, i) => {
      const model = stage.stars[i];
      model.root.visible = !star.taken;
      model.root.position.set(toX(star.x), toY(star.y) + (calm ? 0 : Math.sin(time * 3 + i) * 3), 0);
      model.star.rotation.y = calm ? 0 : Math.sin(time * 2 + i) * 0.75;
    });
    world.bubbles.forEach((bubble, i) => {
      const model = stage.bubbles[i];
      model.root.visible = !bubble.used;
      model.root.position.set(toX(bubble.x), toY(bubble.y) + Math.sin(time * 2 + i) * 2, 4);
    });
    stage.carried.root.visible = world.bubble !== null;
    stage.carried.root.position.set(toX(world.candy.x), toY(world.candy.y), 4);
    if (!calm) stage.carried.root.scale.set(1 + Math.sin(time * 7) * 0.03, 1 - Math.sin(time * 7) * 0.03, 1);

    stage.candy.root.visible = state.candy.visible;
    stage.candy.root.position.set(toX(state.candy.x), toY(state.candy.y), 0);
    stage.candy.root.scale.setScalar(Math.max(0.001, state.candy.scale));
    stage.candy.root.rotation.z = -state.candy.angle;

    stage.bison.root.visible = Boolean(world.goal);
    if (world.goal) stage.bison.update(world.goal, state.bison, dt);

    world.bellows.forEach((item, i) => stage.bellows[i].update(Math.max(0, 1 - (world.frame - item.puffed) / 12)));
    world.thorns.forEach((thorn, i) => {
      const { x, y, angle } = thorn.shape;
      stage.thorns[i].position.set(toX(x), toY(y), 0);
      stage.thorns[i].rotation.z = -angle;
    });
    stage.logs.forEach(log => { log.swirl.rotation.z = calm ? 0 : time * log.spin; });
    stage.switches.forEach(button => button.update(world.gravity, time));
    syncStubs(state.stubs);
    themes.animate(calm ? 0 : time, calm ? 0 : dt);

    shake = Math.max(0, shake - dt * 30);
    const drift = calm ? 0 : Math.sin(time * 0.23);
    placeCamera(camera, { x: drift * 26, y: EYE.y + (calm ? 0 : Math.cos(time * 0.17) * 8), distance: EYE.distance },
      shake ? (Math.random() - 0.5) * shake : 0, shake ? (Math.random() - 0.5) * shake : 0);
    renderer.render(scene, camera);
  }

  const lost = event => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    load,
    render,
    resize,
    event(name, detail, state) {
      if (!state.reducedMotion && name === 'lose' && detail.reason === 'thorn') shake = 8;
    },
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      clearStage();
      themes.dispose();
      kit.dispose();
      renderer.dispose();
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, quality }),
  };
}
