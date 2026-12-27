import * as THREE from '../minecraft/shared/vendor/three/0.180.0/three.module.js';
import { createEffects } from './effects3d.js?v=14';
import { createModels } from './models3d.js?v=14';
import { THEMES, createThemes, themeIndex } from './themes3d.js?v=14';

export { THEMES, themeIndex };

const WIDTH = 960;
const HEIGHT = 540;
export const EYE = { x: 0, y: 84, distance: 1100 };
const NEAR = 200;
const FAR = 9000;

export const toX = x => x - WIDTH / 2;
export const toY = y => HEIGHT / 2 - y;

// Off-axis projection: the z = 0 plane always fills the canvas exactly, wherever the eye is.
export function placeCamera(camera, eye, shakeX = 0, shakeY = 0) {
  const k = NEAR / eye.distance;
  camera.position.set(eye.x, eye.y, eye.distance);
  camera.updateMatrixWorld(true);
  camera.projectionMatrix.makePerspective(
    (shakeX - WIDTH / 2 - eye.x) * k, (shakeX + WIDTH / 2 - eye.x) * k,
    (shakeY + HEIGHT / 2 - eye.y) * k, (shakeY - HEIGHT / 2 - eye.y) * k, NEAR, FAR,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

export function syncModels(models, live, create, remove) {
  const current = new Set(live);
  models.forEach((model, object) => {
    if (current.has(object) && model.skinId === object.skinId && model.birdType === object.birdType) return;
    remove(model);
    models.delete(object);
  });
  current.forEach(object => {
    if (!models.has(object)) models.set(object, create(object));
  });
}

const QUALITY = [
  { ratio: 2, shadows: true }, { ratio: 1.5, shadows: true }, { ratio: 1, shadows: true },
  { ratio: 1, shadows: false }, { ratio: 0.7, shadows: false },
];

export function createView({ canvas, levels, skins, reducedMotion, onLost }) {
  const { SLING, WORLD } = levels;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 1400, 4200);
  const camera = new THREE.PerspectiveCamera();
  const eye = { ...EYE };

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -620, right: 620, top: 420, bottom: -420, near: 100, far: 1700 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.2;
  sun.target.position.set(0, -80, 0);
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  rim.position.set(300, 260, -500);
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x446633, 1);
  scene.add(sun, sun.target, rim, hemisphere);

  const ground = toY(WORLD.ground);
  const models = createModels(THREE, { levels, skins, anisotropy: renderer.capabilities.getMaxAnisotropy() });
  const themes = createThemes(THREE, { renderer, scene, sun, rim, hemisphere, ground });
  const effects = createEffects(THREE, { scene, ground });
  const registry = new Map();
  const sling = models.slingshot(toX(SLING.x), toY(SLING.y), ground);
  const dots = models.aimDots();
  scene.add(sling.root, dots.root);

  let time = 0;
  let shake = 0;
  let quality = 0;
  let frames = 0;
  let frameTime = 0;
  let warmup = 60;
  let dirty = true;
  let disposed = false;
  const size = { width: 0, height: 0 };

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    size.width = box.width;
    size.height = box.height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, QUALITY[quality].ratio));
    renderer.setSize(box.width, box.height, false);
    effects.setScale((canvas.height / HEIGHT) * EYE.distance);
    dirty = true;
  }

  function setQuality(level) {
    quality = level;
    sun.castShadow = QUALITY[level].shadows;
    resize();
  }

  // Compositor throttling and tab switches produce long gaps, so ignore them.
  function measure(delta) {
    if (delta > 250) return;
    if (warmup > 0) { warmup -= 1; return; }
    frames += 1;
    frameTime += delta;
    if (frames < 90) return;
    if (frameTime / frames > 24 && quality < QUALITY.length - 1) {
      setQuality(quality + 1);
      warmup = 45;
    }
    frames = 0;
    frameTime = 0;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  const lost = event => {
    event.preventDefault();
    onLost(new Error('The 3D graphics context was lost'));
  };
  canvas.addEventListener('webglcontextlost', lost);
  resize();

  function createModel(object) {
    const model = object.birdType ? models.bird(object.birdType, object.skinId)
      : object.kind === 'pig' ? models.pig(object) : models.block(object.material, object.size[0], object.size[1]);
    model.skinId = object.skinId;
    model.birdType = object.birdType;
    scene.add(model.root);
    return model;
  }

  function liveObjects(game) {
    const live = [...game.items, ...game.flying, ...game.queueIcons];
    if (game.aimBird) live.push(game.aimBird);
    game.effects.forEach(effect => { if (effect.birdType) live.push(effect); });
    return live;
  }

  function follow(game, step) {
    const calm = reducedMotion();
    const lead = game.flying[0] || (game.dragging ? game.aimBird : null);
    let targetX = lead ? toX(lead.x) * 0.09 : -20;
    let targetY = EYE.y + (lead ? toY(lead.y) * 0.04 : 0);
    if (game.state === 'menu') targetX = Math.sin(time * 0.3) * 70;
    if (calm) { targetX = 0; targetY = EYE.y; }
    const ease = 1 - Math.exp(-step * 2.5);
    eye.x += (targetX - eye.x) * ease;
    eye.y += (targetY - eye.y) * ease;
    shake = Math.max(0, shake - step * 2.6);
    const power = calm ? 0 : shake * shake * 9;
    placeCamera(camera, eye, Math.sin(time * 71) * power, Math.cos(time * 83) * power);
  }

  function render(game, delta) {
    if (disposed) return;
    if (game.paused && !dirty) return;
    dirty = false;
    const step = game.paused ? 0 : Math.min(delta, 50) / 1000;
    time += step;
    if (!game.paused) measure(delta);

    syncModels(registry, liveObjects(game), createModel, model => scene.remove(model.root));
    const watched = game.flying[0] || game.aimBird;
    const context = {
      time, step, calm: reducedMotion(), dragging: game.dragging, danger: game.flying.length > 0,
      targetX: watched ? toX(watched.x) : -330, targetY: watched ? toY(watched.y) : -100,
    };
    registry.forEach((model, object) => {
      const queued = game.queueIcons.indexOf(object);
      model.root.position.set(toX(object.x), toY(object.y), queued < 0 ? 0 : -46);
      model.update(object, context, queued);
    });
    game.flying.forEach(bird => {
      if (step && bird.body.speed > 2) effects.trail(toX(bird.x), toY(bird.y), skins.find(skin => skin.id === bird.skinId).trail);
    });
    [...game.flying, game.aimBird].forEach(bird => {
      if (context.calm) return;
      if (step && bird && bird.birdType === 'treasure') effects.sparkle(toX(bird.x), toY(bird.y), bird !== game.aimBird);
      if (step && bird && ['black', 'firebird'].includes(bird.birdType)) effects.ember(toX(bird.x), toY(bird.y));
    });
    sling.update(game.aimBird, context);
    dots.update(game.dragging && game.aimBird ? game.aimDots : []);
    themes.update(context);
    flyGiant(step, context);
    effects.weapons(game.shots.map(({ kind, x, y, age, life }) => ({ kind, x: toX(x), y: toY(y), age, life })), step);
    effects.update(step);
    if (effects.inVoid()) shake = Math.max(shake, 0.5);
    follow(game, step);
    renderer.render(scene, camera);
  }

  let prepared = false;
  let colossus = null;
  const flight = { life: 0, max: 1, from: 0, to: 0 };

  // The treasure bird at five times his size, flying straight through the level.
  function flyGiant(step, context) {
    if (!colossus) return;
    flight.life = Math.max(0, flight.life - step);
    colossus.root.visible = flight.life > 0;
    if (!colossus.root.visible) return;
    const progress = 1 - flight.life / flight.max;
    const x = flight.from + (flight.to - flight.from) * progress;
    colossus.update({ kind: 'bird', birdType: 'treasure', rotation: 0, scaleX: 1, body: { speed: 9, frictionAir: 0, velocity: { x: 9, y: 0 } } }, context, -1);
    colossus.root.scale.multiplyScalar(5);
    colossus.root.position.set(x, Math.sin(progress * Math.PI) * 24 - 10, 10);
    for (let i = 0; i < 4; i += 1) effects.sparkle(x - 90 - Math.random() * 160, (Math.random() - 0.5) * 380, true);
    shake = Math.max(shake, 0.75);
  }

  // Compiles the treasure bird and storm materials up front, so the first storm does not stutter.
  function prepare() {
    prepared = true;
    colossus = models.bird('treasure', 'classic');
    const boars = [...Object.keys(levels.BOAR_TYPES).map(type => ({ type })), { boss: 'mega' }, { boss: 'mpig' }, { big: true }];
    const cast = [models.bird('treasure', 'classic').root, models.goldSample(), ...boars.map(boar => models.pig(boar).root)];
    scene.add(colossus.root);
    scene.add(...cast);
    renderer.compile(scene, camera);
    scene.remove(...cast);
    effects.setGhost(drawGhost());
  }

  const previewScene = new THREE.Scene();
  previewScene.background = new THREE.Color(0xbfe6fb);
  const previewLight = new THREE.DirectionalLight(0xffffff, 3);
  previewLight.position.set(-2, 4, 5);
  previewScene.add(previewLight, new THREE.HemisphereLight(0xffffff, 0x8a9a70, 1.6));
  const previewCamera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  previewCamera.position.set(0, 14, 160);
  previewCamera.lookAt(0, 9, 0);

  const previews = new Map();

  // Reuses the main context; the next rendered frame replaces the preview before it is shown.
  function drawSkin(target, skinId, type) {
    const key = `${type}-${skinId}`;
    if (!previews.has(key)) previews.set(key, renderSkin(target.width, skinId, type));
    target.getContext('2d').drawImage(previews.get(key), 0, 0, target.width, target.height);
  }

  function renderSkin(width, skinId, type) {
    const model = models.bird(type, skinId);
    model.root.scale.setScalar(20 / levels.BIRDS[type].radius);
    return renderPreview(width, model);
  }

  function renderPreview(width, model) {
    const target = document.createElement('canvas');
    target.width = width;
    target.height = width;
    const pixels = Math.min(target.width, Math.floor(size.width), Math.floor(size.height));
    previewScene.add(model.root);
    previewScene.environment = scene.environment;
    renderer.setViewport(0, 0, pixels, pixels);
    renderer.setScissor(0, 0, pixels, pixels);
    renderer.setScissorTest(true);
    renderer.render(previewScene, previewCamera);
    const side = pixels * renderer.getPixelRatio();
    target.getContext('2d').drawImage(canvas, 0, canvas.height - side, side, side, 0, 0, target.width, target.height);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, size.width, size.height);
    previewScene.remove(model.root);
    dirty = true;
    return target;
  }

  // The giant apparition: the treasure bird on black, which additive blending turns see-through.
  function drawGhost() {
    const model = models.bird('treasure', 'classic');
    const pose = { birdType: 'treasure', rotation: 0, x: SLING.x, y: SLING.y };
    for (let i = 0; i < 40; i += 1) model.update(pose, { time: 1 + i * 0.03, step: 0.03, calm: false, dragging: false }, -1);
    model.root.position.set(0, 0, 0);
    const sky = previewScene.background;
    previewScene.background = new THREE.Color(0x000000);
    previewCamera.position.set(0, 14, 480);
    previewCamera.far = 700;
    previewCamera.updateProjectionMatrix();
    const picture = renderPreview(512, model);
    previewScene.background = sky;
    previewCamera.position.set(0, 14, 160);
    const texture = new THREE.CanvasTexture(picture);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', lost);
    renderer.dispose();
  }

  return {
    render,
    drawSkin,
    dispose,
    loadLevel(index) {
      registry.forEach(model => scene.remove(model.root));
      registry.clear();
      effects.clear();
      flight.life = 0;
      sling.reset();
      shake = 0;
      themes.restore();
      themes.show(themeIndex(index));
      if (!prepared) prepare();
      dirty = true;
    },
    impact(object, strength, x, y) {
      const model = registry.get(object);
      if (model && model.hit) model.hit(strength);
      if (strength > 5) effects.dust(toX(x), toY(y), Math.min(1, strength / 16));
    },
    shatter(item) {
      if (item.kind === 'pig') effects.pop(toX(item.x), toY(item.y), item.big || Boolean(item.boss));
      if (item.kind !== 'pig' || item.frozen) effects.shatter(toX(item.x), toY(item.y), item.rotation, item.frozen ? 'ice' : item.golden ? 'gold' : item.material, item.size || [44, 44]);
    },
    explode(x, y, radius) {
      effects.explode(toX(x), toY(y), radius);
      shake = Math.max(shake, Math.min(1, radius / 100));
    },
    treasure(x, y) {
      effects.treasure(toX(x), toY(y));
      shake = 0.7;
    },
    storm() { if (!reducedMotion()) effects.storm(); },
    gild(x, y) { effects.gild(toX(x), toY(y)); },
    strike(x, y) {
      effects.strike(toX(x), toY(y));
      shake = Math.max(shake, 0.6);
    },
    frost(x, y, targetX, targetY) { effects.frost(toX(x), toY(y), Math.atan2(y - targetY, targetX - x)); },
    blackHole(x, y, time) { effects.openVoid(toX(x), toY(y), time, true); },
    laser(x, y, endX, endY, hitX, hitY) {
      effects.laser(toX(x), toY(y), toX(endX), toY(endY), toX(hitX), toY(hitY));
      shake = Math.max(shake, 0.35);
    },
    diamond(x, y, time) { effects.diamond(toX(x), toY(y), time); },
    reveal(x, y) {
      effects.reveal(toX(x), toY(y));
      effects.ascend(toX(x));
      effects.title('GOD OF GODS', reducedMotion());
      shake = Math.max(shake, 0.5);
    },
    openVoid(x, y, time) {
      effects.openVoid(toX(x), toY(y), time);
      themes.devour(toX(x), toY(y), time);
    },
    announce(text) { effects.title(text, reducedMotion()); },
    giant(from, to, time) {
      Object.assign(flight, { life: time, max: time, from: toX(from), to: toX(to) });
      effects.title('INFINITE POWER', false);
    },
    sweep(from, to, time) { effects.sweep(toX(from), toX(to), time); },
    nova(x, y) {
      effects.nova(toX(x), toY(y), reducedMotion());
      themes.rebirth();
      shake = 1;
    },
    ability(x, y, color) { effects.ring(toX(x), toY(y), 46, color); },
    score(points, x, y) { effects.score(points, toX(x), toY(y)); },
    setQuality,
    stats: () => ({
      quality, ratio: renderer.getPixelRatio(), models: registry.size, geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    }),
  };
}
