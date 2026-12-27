import * as THREE from '../minecraft/shared/vendor/three/0.180.0/three.module.js';

function addMesh(parent, geometry, material, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, -y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

function backdrop(scene, width, height) {
  const sky = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 uvPoint;
      void main() {
        uvPoint = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 uvPoint;
      void main() {
        vec2 p = uvPoint;
        float glow = 1.0 - smoothstep(0.03, 0.68, length((p - vec2(0.77, 0.62)) * vec2(1.0, 0.8)));
        vec3 sky = mix(vec3(0.30, 0.21, 0.33), vec3(0.035, 0.045, 0.10), p.y);
        sky += glow * vec3(0.22, 0.12, 0.10);
        gl_FragColor = vec4(sky, 1.0);
      }`,
  });
  addMesh(scene, new THREE.PlaneGeometry(width, height), sky, width / 2, height / 2, -220, 1, 1, 1);
  const moon = new THREE.MeshBasicMaterial({ color: 0xf9c995 });
  const round = new THREE.SphereGeometry(1, 20, 12);
  addMesh(scene, round, moon, width * 0.77, 155, -195, 57, 57, 12);

  const rock = new THREE.LatheGeometry([
    new THREE.Vector2(0.86, -0.5), new THREE.Vector2(1, -0.29), new THREE.Vector2(0.68, 0.12),
    new THREE.Vector2(0.32, 0.39), new THREE.Vector2(0.08, 0.5),
  ], 6);
  for (const [layer, count, color] of [[0, 17, 0x625770], [1, 15, 0x49485c], [2, 14, 0x303949]]) {
    const stone = new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
    for (let i = 0; i < count; i++) {
      const x = (i + 0.36 * Math.sin(i * 2.7 + layer)) * width / (count - 1);
      const ridge = 75 + 200 * Math.pow(0.5 + 0.5 * Math.sin(i * 2.1 + layer * 0.84), 1.65);
      const cap = 42 + 33 * Math.abs(Math.cos(i * 1.5));
      const pillar = addMesh(scene, rock, stone, x, 465 - ridge / 2, -175 + layer * 45 - i * 0.05, cap, ridge + 70, 17);
      pillar.rotation.set(0.1, (i + layer) * 1.9, 0.20 * Math.cos(i * 2 + layer));
    }
  }
}

function makeWater(scene, width, height, waterline) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 uvPoint;
      void main() {
        uvPoint = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 uvPoint;
      uniform float time;
      void main() {
        float depth = 1.0 - uvPoint.y;
        float waves = sin(uvPoint.x * 72.0 + time * 1.5 + depth * 3.0) * 0.32
                    + sin(uvPoint.x * 129.0 - time + depth * 7.0) * 0.12;
        float band = fract(depth * 3.6 + waves);
        vec3 water = mix(vec3(0.07, 0.16, 0.29), vec3(0.28, 0.48, 0.63), pow(1.0 - band, 3.0));
        float foam = max(1.0 - smoothstep(0.0, 0.09, depth), (1.0 - smoothstep(0.0, 0.09, band)) * 0.5);
        gl_FragColor = vec4(mix(water, vec3(0.65, 0.83, 0.87), foam), 1.0);
      }`,
  });
  addMesh(scene, new THREE.PlaneGeometry(width, height - waterline), material, width / 2, (height + waterline) / 2, 54, 1, 1, 1);
  return material;
}

function makeTerrain(scene, width, height, waterline) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Cannot create the 3D terrain texture');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  const face = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
  const plane = new THREE.PlaneGeometry(width, height);
  addMesh(scene, plane, face, width / 2, height / 2, 0, 1, 1, 1);
  const side = new THREE.MeshStandardMaterial({ color: 0x526070, roughness: 0.96, side: THREE.DoubleSide });
  const walls = addMesh(scene, new THREE.BufferGeometry(), side, 0, 0, 0, 1, 1, 1);
  const image = context.createImageData(width, height);
  const exposure = new Uint16Array(width);

  return mask => {
    const sides = [];
    const segment = (x, y, endX, endY) => {
      // Offset the back edge only; the visible front still follows the collision mask.
      sides.push(x, -y, 0, endX, -endY, 0, x + 14, 10 - y, -35,
        endX, -endY, 0, endX + 14, 10 - endY, -35, x + 14, 10 - y, -35);
    };
    exposure.fill(0);
    for (let y = 0; y < waterline; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const pixel = i * 4;
        if (!mask[i]) {
          exposure[x] = 0;
          image.data[pixel + 3] = 0;
          continue;
        }
        if (y === 0 || !mask[i - width]) segment(x, y, x + 1, y);
        if (x === width - 1 || !mask[i + 1]) segment(x + 1, y, x + 1, y + 1);
        if (x === 0 || !mask[i - 1]) segment(x, y + 1, x, y);
        if (y === waterline - 1 || !mask[i + width]) segment(x + 1, y + 1, x, y + 1);

        const depth = exposure[x]++;
        const grain = ((Math.imul(x + 23, 374761393) ^ Math.imul(y + 19, 668265263)) >>> 27) - 16;
        const strata = Math.sin(y * 0.10 + x * 0.047 + Math.sin(x * 0.017 + y * 0.013) * 3.4);
        const mineral = Math.cos(x * 0.082 - y * 0.027);
        const rim = Math.max(0, 1 - depth / 10);
        const shade = strata * 12 + mineral * 8 + grain * 0.35 + rim * 65 - Math.min(depth, 90) * 0.2;
        image.data[pixel] = 81 + shade + 16 * Math.max(0, strata);
        image.data[pixel + 1] = 89 + shade;
        image.data[pixel + 2] = 108 + shade + 4 * mineral;
        image.data[pixel + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    texture.needsUpdate = true;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(sides, 3));
    geometry.computeVertexNormals();
    walls.geometry.dispose();
    walls.geometry = geometry;
  };
}

function makeModels(scene) {
  const model = (color, roughness = 0.67) => new THREE.MeshStandardMaterial({ color, roughness });
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  const dark = model(0x222b40);
  const cream = model(0xfff1c9);
  const steel = model(0x8bc2cb, 0.29);
  const gold = model(0xf0b84c, 0.34);
  const coral = model(0xf28567);
  const teal = model(0x59cabc);
  const dolls = [coral, coral, teal, teal].map((body, i) => {
    const group = new THREE.Group();
    scene.add(group);
    addMesh(group, sphere, body, -3, 6, 2, 10, 5, 6);
    addMesh(group, sphere, body, 1, -1, 4, 7, 9, 6);
    addMesh(group, sphere, body, 3, -9, 5, 8, 7, 6);
    addMesh(group, sphere, cream, 6, -10, 10, 3.4, 4, 1.3);
    addMesh(group, sphere, dark, 7.4, -10, 11.2, 1.3, 2.2, 0.7);
    addMesh(group, sphere, dark, -0.5, -13, 7, 7.6, 3, 5.5);
    addMesh(group, sphere, i % 2 ? steel : gold, -3, -14, 11, 2.5, 2.5, 1.4);
    return group;
  });
  const launcher = new THREE.Group();
  scene.add(launcher);
  addMesh(launcher, cylinder, dark, 7, 0, 0, 3.8, 19, 3.8).rotation.z = Math.PI / 2;
  addMesh(launcher, cylinder, gold, 15, 0, 0, 4.5, 3, 4.5).rotation.z = Math.PI / 2;
  addMesh(launcher, cylinder, steel, 3, 0, 0, 4.3, 4, 4.3).rotation.z = Math.PI / 2;
  const grenade = addMesh(scene, sphere, model(0x83a94d), 0, 0, 28, 5, 6, 5);
  const rocket = addMesh(scene, sphere, model(0xff8145), 0, 0, 28, 7.5, 3, 3);

  return {
    update(game) {
      for (let i = 0; i < dolls.length; i++) {
        const character = game?.characters[i];
        const doll = dolls[i];
        doll.visible = Boolean(character?.alive);
        if (!doll.visible) continue;
        doll.position.set(character.x, -character.y, 22);
        doll.scale.x = character.facing;
      }
      const active = game?.characters[game.active];
      launcher.visible = Boolean(active?.alive && game.phase === 'active' && game.weapon === 'launcher');
      if (launcher.visible) {
        launcher.position.set(active.x, -active.y, 32);
        launcher.scale.x = active.facing;
        launcher.rotation.z = active.facing * game.angle * Math.PI / 180;
      }
      const shot = game?.projectile;
      grenade.visible = shot?.weapon === 'grenade';
      rocket.visible = shot?.weapon === 'launcher';
      if (shot) {
        const projectile = grenade.visible ? grenade : rocket;
        projectile.position.set(shot.x, -shot.y, 29);
        projectile.rotation.z = Math.atan2(-shot.vy, shot.vx);
      }
    },
  };
}

export function createView(canvas, { WIDTH, HEIGHT, WATER }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(WIDTH, HEIGHT, false);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, WIDTH, 0, -HEIGHT, 1, 1000);
  camera.position.z = 600;
  scene.add(new THREE.HemisphereLight(0xbadfff, 0x696174, 1.65));
  const sun = new THREE.DirectionalLight(0xffd4a2, 2.65);
  sun.position.set(280, 120, 420);
  scene.add(sun);
  backdrop(scene, WIDTH, HEIGHT);
  const water = makeWater(scene, WIDTH, HEIGHT, WATER);
  const updateTerrain = makeTerrain(scene, WIDTH, HEIGHT, WATER);
  const models = makeModels(scene);
  let lastTerrain = null;
  let version = -1;
  let time = 0;

  return {
    render(game, idleTerrain, elapsed, view) {
      const terrain = game?.terrain ?? idleTerrain;
      const terrainVersion = game?.terrainVersion ?? 0;
      if (lastTerrain !== terrain || version !== terrainVersion) {
        updateTerrain(terrain);
        lastTerrain = terrain;
        version = terrainVersion;
      }
      models.update(game);
      time = (time + elapsed) % (Math.PI * 4);
      water.uniforms.time.value = time;
      camera.left = view.x;
      camera.right = view.x + WIDTH / view.zoom;
      camera.top = -view.y;
      camera.bottom = -view.y - HEIGHT / view.zoom;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    dispose() {
      renderer.dispose();
    },
  };
}
