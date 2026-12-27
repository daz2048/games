import { BIOMES } from './biomes3d.js?v=14';
import { createScenery } from './scenery3d.js?v=14';
import { canvasTexture, merge, random, roundedBox } from './shapes3d.js?v=14';

export const LEVELS_PER_THEME = 5;
// The last setting belongs to the last level only; the others take turns.
export const LAST_LEVEL = 999;
export const themeIndex = level => (level === LAST_LEVEL ? THEMES.length - 1 : Math.floor(level / LEVELS_PER_THEME) % (THEMES.length - 1));

export const THEMES = [
  {
    id: 'meadow', sky: [0x2f8fe8, 0x7cc6f7, 0xe2f5ff], fog: [0xcdeaf8, 1500, 5200], exposure: 0.98, environment: 0.5,
    sun: { color: 0xfff1d4, power: 3.1, at: [-330, 560, 520], disc: [-900, 760, 0xffe9a8, 520] }, rim: [0xbfe4ff, 0.9], hemisphere: [0xcfeaff, 0x5a8a3a, 1],
    grass: [0x69b53a, 0x4d9a2e, 0x9ad45a], hills: [0x6fbf45, 0x5aa958, 0x6db08e], tree: 'round', leaves: [0x4fa336, 0x72bd3f, 0x3c8a3a], flowers: [0xffffff, 0xffd84a, 0xff7fa8, 0xb98cff],
    clouds: 0xffffff, drift: { kind: 'seed', color: 0xffffff }, landmark: 'windmill',
  },
  {
    id: 'autumn', sky: [0x5b9bc9, 0xb9d3d6, 0xffe6bd], fog: [0xf4dcb6, 1300, 4600], exposure: 0.98, environment: 0.45,
    sun: { color: 0xffdca6, power: 3.1, at: [-420, 430, 500], disc: [-760, 600, 0xffc97a, 520] }, rim: [0xffcf8a, 1.1], hemisphere: [0xffeacb, 0x7a5a2c, 1],
    grass: [0xa9973a, 0x8c7a2c, 0xd0a63e], hills: [0xb98a35, 0xa8673a, 0x9a8478], tree: 'round', leaves: [0xe07b22, 0xc9452a, 0xeeb12f], flowers: [0xe8542e, 0xffb52e],
    clouds: 0xfff4e2, drift: { kind: 'leaf', colors: [0xe8842a, 0xd9482a, 0xf0b52e] }, landmark: 'pumpkins',
  },
  {
    id: 'sunset', sky: [0x3b2a78, 0xd9567a, 0xffb765], fog: [0xf39a6d, 1100, 4300], exposure: 1.02, environment: 0.45,
    sun: { color: 0xffb070, power: 3.2, at: [-480, 330, 470], disc: [430, 300, 0xffe08a, 820] }, rim: [0xff7ab0, 1.9], hemisphere: [0xffc2b0, 0x5a4a50, 1.05],
    grass: [0x8f8a3c, 0x73692f, 0xc79a4a], hills: [0x8a5a4a, 0x74466a, 0x7a4f88], tree: 'pine', leaves: [0x4d6a3f, 0x3d5644, 0x6a7040], flowers: [0xff9a5a, 0xffd36a],
    clouds: 0xffb9a4, drift: { kind: 'seed', color: 0xffe0a0 }, landmark: 'balloon',
  },
  {
    id: 'night', sky: [0x070d2c, 0x18306a, 0x4a6cae], fog: [0x30508e, 1200, 4600], exposure: 1.08, environment: 0.55,
    sun: { color: 0xbdd2ff, power: 2.9, at: [-300, 520, 540], disc: [820, 640, 0xf4f7ff, 430] }, rim: [0x7fa8ff, 2.2], hemisphere: [0x9ab8ff, 0x26405a, 1.25],
    grass: [0x2f6a5a, 0x245348, 0x4a8f72], hills: [0x28566a, 0x234a72, 0x2c4a86], tree: 'pine', leaves: [0x1f5a50, 0x2a6a5a, 0x1c4a52], flowers: [0x9fd0ff, 0xe8f0ff],
    clouds: 0x6d86c0, drift: { kind: 'firefly', color: 0xf4ff8a }, landmark: 'castle', stars: true,
  },
  ...BIOMES,
];

const KEEP_BUILT = 3;
const DRIFTS = {
  seed: { size: 1.5, count: 26, rise: 8, span: 340, wind: 24, sway: 22, opacity: 0.8 },
  firefly: { size: 2.3, count: 26 },
  leaf: { count: 34, rise: -34, span: 440, wind: 24, sway: 22 },
  snow: { size: 2, count: 110, rise: -46, span: 470, wind: 14, sway: 16, opacity: 0.95 },
  bubble: { size: 3.6, count: 46, rise: 44, span: 460, wind: 0, sway: 9, opacity: 0.5 },
  ember: { size: 1.9, count: 60, rise: 40, span: 420, wind: 18, sway: 16, opacity: 1 },
  rain: { count: 150, rise: -640, span: 520, wind: -60, sway: 0, opacity: 0.45, upright: true },
};

export function createThemes(THREE, { renderer, scene, sun, rim, hemisphere, ground }) {
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const prop = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  const lit = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false });
  const glowing = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const gloss = new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.6, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.45 });
  const space = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, fog: false });
  const rainbow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, opacity: 0.6, depthWrite: false });
  const aurora = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const dummy = new THREE.Object3D();
  const built = new Map();
  let active = null;

  const glowTexture = canvasTexture(THREE, 256, 256, g => {
    const fill = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, 1], [0.16, 0.95], [0.2, 0.42], [0.5, 0.12], [1, 0]].forEach(([stop, alpha]) => fill.addColorStop(stop, `rgba(255,255,255,${alpha})`));
    g.fillStyle = fill;
    g.fillRect(0, 0, 256, 256);
  });
  // Neutral ground detail: soft patches, blades, specks and small stones. Every setting tints it.
  const speckle = canvasTexture(THREE, 1024, 1024, (g, w, h) => {
    const rand = random(5);
    const wrapped = (x, y, reach, draw) => {
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -reach && x + dx < w + reach && y + dy > -reach && y + dy < h + reach) draw(x + dx, y + dy);
    };
    g.fillStyle = '#dcdcdc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i += 1) {
      const radius = 50 + rand() * 120;
      const tone = rand() > 0.5 ? '255,255,255' : '70,78,60';
      const strength = 0.1 + rand() * 0.16;
      wrapped(rand() * w, rand() * h, radius, (x, y) => {
        const fill = g.createRadialGradient(x, y, 0, x, y, radius);
        fill.addColorStop(0, `rgba(${tone},${strength})`);
        fill.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = fill;
        g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      });
    }
    g.lineCap = 'round';
    for (let i = 0; i < 9000; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      g.strokeStyle = rand() > 0.5 ? `rgba(255,255,255,${0.1 + rand() * 0.4})` : `rgba(50,60,38,${0.08 + rand() * 0.26})`;
      g.lineWidth = 1 + rand() * 1.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 8, y - 4 - rand() * 12);
      g.stroke();
    }
    for (let i = 0; i < 130; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const size = 2 + rand() * 4;
      g.fillStyle = 'rgba(60,60,56,.35)';
      g.beginPath(); g.ellipse(x + 1, y + 1.5, size * 1.2, size * 0.8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(246,244,238,.75)';
      g.beginPath(); g.ellipse(x, y, size, size * 0.65, 0, 0, Math.PI * 2); g.fill();
    }
  });
  const tiled = (across, along) => {
    const texture = speckle.clone();
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(across, along);
    texture.anisotropy = 8;
    return texture;
  };
  const turfMap = tiled(13, 6);
  const slopeMap = tiled(12, 2.5);
  const turf = new THREE.MeshStandardMaterial({ map: turfMap, bumpMap: turfMap, bumpScale: 2.2, vertexColors: true, roughness: 0.95 });
  const slope = new THREE.MeshStandardMaterial({ map: slopeMap, bumpMap: slopeMap, bumpScale: 3, vertexColors: true, roughness: 0.95 });

  const breeze = { value: 0 };
  const grass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  grass.onBeforeCompile = shader => {
    shader.uniforms.breeze = breeze;
    shader.vertexShader = `uniform float breeze;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 rooted = instanceMatrix[3].xyz;
      transformed.x += (sin(breeze * 1.6 + rooted.x * 0.018 + rooted.z * 0.03) * 0.16 + sin(breeze * 3.7 + rooted.x * 0.07) * 0.05) * position.y * position.y;`);
  };

  // A clump of curved blades, dark at the root and bright at the tip. Blades face the camera.
  function grassClump() {
    const blades = [[-0.5, 0.75, -0.42], [-0.26, 1, -0.18], [0, 1.15, 0.06], [0.24, 0.95, 0.24], [0.48, 0.7, 0.46], [0.1, 0.62, -0.34], [-0.12, 0.66, 0.36]];
    const position = [];
    const normal = [];
    const colors = [];
    blades.forEach(([x, height, lean], blade) => {
      const rows = [0, 0.4, 0.75, 1].map(k => ({ x: x + lean * k * k, y: height * k, half: 0.085 * (1 - k * k), light: 0.5 + k * 0.62 }));
      const vertex = (row, side) => {
        position.push(row.x + side * row.half, row.y, blade * 0.03);
        normal.push(side * 0.25, 0.8, 0.55);
        colors.push(row.light, row.light, row.light * 0.92);
      };
      for (let i = 0; i < 3; i += 1) {
        const [low, high] = [rows[i], rows[i + 1]];
        vertex(low, -1); vertex(low, 1); vertex(high, 1);
        if (i < 2) { vertex(low, -1); vertex(high, 1); vertex(high, -1); }
      }
    });
    const geometry = new THREE.BufferGeometry();
    Object.entries({ position, normal, color: colors }).forEach(([name, values]) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3)));
    return geometry;
  }

  function skyDome([top, middle, horizon]) {
    const geometry = new THREE.SphereGeometry(6000, 32, 48);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    const stops = [horizon, middle, top].map(hex => new THREE.Color(hex));
    const color = new THREE.Color();
    for (let i = 0; i < geometry.attributes.position.count; i += 1) {
      const height = Math.max(0, geometry.attributes.position.getY(i) / 6000);
      if (height < 0.12) color.copy(stops[0]).lerp(stops[1], height / 0.12);
      else color.copy(stops[1]).lerp(stops[2], Math.min(1, (height - 0.12) / 0.3));
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  }

  function environment(theme) {
    const studio = new THREE.Scene();
    studio.add(skyDome(theme.sky));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(900, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.sun.color).multiplyScalar(14) }));
    lamp.position.set(-2600, 3600, 2800);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(5900, 24), new THREE.MeshBasicMaterial({ color: theme.grass[1] }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -500;
    studio.add(lamp, floor);
    const generator = new THREE.PMREMGenerator(renderer);
    const target = generator.fromScene(studio, 0.02, 10, 9000);
    generator.dispose();
    studio.traverse(node => { if (node.isMesh) { node.geometry.dispose(); node.material.dispose(); } });
    return target;
  }

  function field(theme, rand) {
    const geometry = new THREE.PlaneGeometry(4200, 1500, 90, 40);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, ground, -500);
    const [base, dark, light] = theme.grass.map(hex => new THREE.Color(hex));
    const { position } = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const wave = Math.sin(x * 0.011 + z * 0.02) * Math.cos(z * 0.017 - x * 0.006);
      color.copy(base).lerp(wave > 0 ? light : dark, Math.abs(wave) * 0.45 + rand() * 0.1);
      color.toArray(colors, i * 3);
      if (Math.abs(z) > 90) position.setY(i, ground + Math.sin(x * 0.009 + z * 0.012) * Math.min(1, (Math.abs(z) - 90) / 200) * 7 - 2);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, turf);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Rolling ridge; also returns its height so trees can stand on it.
  function ridge(hex, z, height, seed) {
    const width = 5200;
    const depth = 520;
    const rise = x => height * (0.55 + 0.27 * Math.sin(x * 0.0031 + seed) + 0.18 * Math.sin(x * 0.0074 + seed * 2.3));
    const surface = (x, t) => ground - 8 + rise(x) * Math.sin(Math.min(1, t) * Math.PI * 0.5);
    const geometry = new THREE.PlaneGeometry(width, depth, 110, 8);
    geometry.rotateX(-Math.PI / 2);
    const { position } = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    const base = new THREE.Color(hex);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const t = 0.5 - position.getZ(i) / depth;
      position.setY(i, surface(x, t));
      color.copy(base).multiplyScalar(0.82 + t * 0.3 + Math.sin(x * 0.02 + t * 6) * 0.05).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, slope);
    mesh.position.z = z - depth / 2;
    return { mesh, at: (x, t) => [x, surface(x, t), z - t * depth] };
  }

  function scatter(geometry, material, items, shadows = false) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const color = new THREE.Color();
    items.forEach(({ at, scale, turn = 0, tint = 0xffffff }, i) => {
      dummy.position.set(...at);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(tint));
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    return mesh;
  }

  function lumpy(detail, seed) {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const bump = 1 + 0.11 * Math.sin(x * 5 + seed) * Math.sin(y * 6 + seed * 2) * Math.cos(z * 5);
      position.setXYZ(i, x * bump, y * bump, z * bump);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  function treeShape(kind) {
    const trunk = { geo: new THREE.CylinderGeometry(0.06, 0.1, 0.6, 8), at: [0, 0.3, 0], color: 0x9a7350 };
    if (kind === 'pine') {
      return merge(THREE, [trunk, ...[[0.42, 0.62, 0.55], [0.33, 0.55, 0.88], [0.22, 0.5, 1.2]].map(([radius, height, y]) => ({
        geo: new THREE.ConeGeometry(radius, height, 9), at: [0, y, 0], rot: [0, y * 3, 0], color: 0xffffff,
      }))]);
    }
    return merge(THREE, [trunk,
      { geo: lumpy(2, 1), at: [0, 0.98, 0], scale: [0.48, 0.46, 0.48], color: 0xffffff },
      { geo: lumpy(2, 2), at: [0.28, 0.76, 0.12], scale: [0.31, 0.29, 0.31], color: 0xe6e6e6 },
      { geo: lumpy(2, 3), at: [-0.29, 0.8, 0.06], scale: [0.33, 0.3, 0.32], color: 0xf2f2f2 },
    ]);
  }

  const shared = new Set([matte, prop, foliage, lit, turf, slope, grass, glowing, gloss, gold, space, rainbow, aurora]);
  const scenery = createScenery(THREE, { ground, scatter, materials: { prop, foliage, glowing, gloss, gold, space, rainbow, aurora } });

  function plants(theme, rand, group, hill) {
    const pebbles = theme.tuft === 'pebble';
    const place = () => {
      for (;;) {
        const x = (rand() - 0.5) * 1500;
        const z = 170 - rand() * 560;
        if (Math.abs(z) > 34) return [x, ground - 1, z];
      }
    };
    const tone = () => theme.grass[Math.floor(rand() * 3)];
    if (pebbles) {
      group.add(scatter(scenery.pebble(), matte, Array.from({ length: 240 }, () => ({ at: place(), scale: 3 + rand() * 6, turn: (rand() - 0.5) * 1.2, tint: tone() }))));
    }
    if (!pebbles || theme.dryGrass) {
      const clump = grassClump();
      const tint = () => (theme.dryGrass ? theme.dryGrass : tone());
      // Low in front of the playfield, taller towards the hills.
      const field = Array.from({ length: pebbles ? 260 : 2300 }, () => {
        const at = place();
        return { at, scale: (at[2] > 0 ? 6 : 8) + rand() * (at[2] > 0 ? 5 : 8 - at[2] * 0.012), turn: (rand() - 0.5) * 1.1, tint: tint() };
      });
      const slopes = pebbles || !hill || theme.sea ? [] : Array.from({ length: 900 }, () => ({
        at: hill.at((rand() - 0.5) * 1900, rand() * 0.75), scale: 13 + rand() * 13, turn: (rand() - 0.5) * 1.1, tint: rand() > 0.4 ? theme.hills[0] : tone(),
      }));
      group.add(scatter(clump, grass, [...field, ...slopes]));
    }
    if (!theme.flowers) return;
    const flower = scenery.bloom(theme.bloom) || merge(THREE, [
      { geo: new THREE.CylinderGeometry(0.05, 0.05, 1, 5), at: [0, 0.5, 0], color: 0x7fae5a },
      ...[0, 1, 2, 3, 4].map(i => ({ geo: new THREE.SphereGeometry(0.2, 8, 6), at: [Math.cos(i * 1.257) * 0.22, 1.05 + Math.sin(i * 1.257) * 0.22, 0], scale: [1, 1, 0.5] })),
      { geo: new THREE.SphereGeometry(0.15, 8, 6), at: [0, 1.05, 0.1], color: 0xffcf3a },
    ]);
    const bloom = { glowshroom: glowing, crystal: gloss }[theme.bloom] || matte;
    group.add(scatter(flower, bloom, Array.from({ length: 90 }, () => ({
      at: place(), scale: 7 + rand() * 4, turn: (rand() - 0.5) * 0.8, tint: theme.flowers[Math.floor(rand() * theme.flowers.length)],
    }))));
  }

  const LANDMARKS = {
    ...scenery.landmarks,
    windmill(group) {
      const tower = new THREE.Mesh(merge(THREE, [
        { geo: new THREE.CylinderGeometry(32, 48, 150, 10), at: [0, 75, 0], color: 0xf4ead6 },
        { geo: new THREE.ConeGeometry(43, 46, 10), at: [0, 172, 0], color: 0xb8452f },
        { geo: roundedBox(THREE, 24, 40, 8, 2), at: [0, 20, 44], color: 0x7a4a28 },
        { geo: roundedBox(THREE, 16, 18, 6, 2), at: [0, 96, 37], color: 0x4a88a8 },
      ]), prop);
      const sails = new THREE.Mesh(merge(THREE, [0, 1, 2, 3].flatMap(i => {
        const angle = (i * Math.PI) / 2;
        const spot = distance => [-Math.sin(angle) * distance, Math.cos(angle) * distance, 0];
        return [
          { geo: roundedBox(THREE, 4, 104, 4, 1), at: spot(52), rot: [0, 0, angle], color: 0x7a4a28 },
          { geo: roundedBox(THREE, 24, 76, 2, 0.6), at: spot(64), rot: [0, 0, angle], color: 0xfffaf0 },
        ];
      })), prop);
      sails.position.set(0, 148, 50);
      tower.add(sails);
      tower.position.set(-150, ground - 4, -620);
      tower.rotation.y = 0.18;
      group.add(tower);
      return ({ step, calm }) => { if (!calm) sails.rotation.z -= step * 0.55; };
    },
    pumpkins(group, rand) {
      const pumpkin = merge(THREE, [
        ...Array.from({ length: 8 }, (_, i) => ({ geo: new THREE.SphereGeometry(1, 14, 12), at: [Math.cos(i * 0.785) * 0.42, 0.66, Math.sin(i * 0.785) * 0.42], scale: [0.5, 0.7, 0.5], color: i % 2 ? 0xf08320 : 0xe2701a })),
        { geo: new THREE.CylinderGeometry(0.09, 0.15, 0.42, 8), at: [0, 1.45, 0], rot: [0, 0, 0.25], color: 0x5f7a34 },
      ]);
      group.add(scatter(pumpkin, prop, [[-250, -95, 19], [-215, -110, 13], [-60, -150, 17], [40, -130, 12], [395, -120, 20], [430, -100, 13], [-440, -140, 22]].map(([x, z, scale]) => ({
        at: [x, ground - 2, z], scale, turn: rand() * 6,
      })), true));
      const outline = new THREE.Shape([new THREE.Vector2(-78, 0), new THREE.Vector2(78, 0), new THREE.Vector2(0, 58)]);
      const gable = new THREE.ExtrudeGeometry(outline, { depth: 108, bevelEnabled: false });
      const hut = new THREE.Mesh(merge(THREE, [
        { geo: roundedBox(THREE, 130, 74, 90, 3), at: [0, 37, 0], color: 0x9a6236 },
        { geo: gable, at: [0, 72, -54], color: 0x8a3f2c },
        { geo: roundedBox(THREE, 26, 46, 6, 2), at: [-26, 23, 46], color: 0x4e2c18 },
        { geo: roundedBox(THREE, 26, 24, 6, 2), at: [30, 40, 46], color: 0xffd98a },
        { geo: roundedBox(THREE, 16, 48, 16, 2), at: [38, 118, -8], color: 0x8b8078 },
      ]), prop);
      hut.position.set(-190, ground - 4, -520);
      hut.rotation.y = 0.35;
      group.add(hut);
      return () => {};
    },
    balloon(group) {
      const craft = new THREE.Group();
      const stripes = [0xe8453c, 0xffe2a8];
      craft.add(new THREE.Mesh(merge(THREE, [
        ...Array.from({ length: 12 }, (_, i) => ({ geo: new THREE.SphereGeometry(1, 6, 20, (i * Math.PI) / 6, Math.PI / 6), scale: [74, 86, 74], color: stripes[i % 2] })),
        { geo: new THREE.CylinderGeometry(30, 14, 30, 14), at: [0, -84, 0], color: 0xc93a34 },
        { geo: roundedBox(THREE, 32, 24, 28, 4), at: [0, -136, 0], color: 0xa8703a },
        ...[[-12, 10], [12, 10], [-12, -10], [12, -10]].map(([x, z]) => ({ geo: new THREE.CylinderGeometry(1, 1, 34, 5), at: [x, -110, z], color: 0x4a2c1c })),
      ]), prop));
      craft.position.set(-120, 190, -800);
      group.add(craft);
      const bales = merge(THREE, [
        { geo: new THREE.CylinderGeometry(1, 1, 1.5, 22), at: [0, 0.96, 0], rot: [Math.PI / 2, 0, 0], color: 0xe0b358 },
        { geo: new THREE.TorusGeometry(0.62, 0.05, 6, 24), at: [0, 0.96, 0.76], color: 0xb98a3a },
        { geo: new THREE.TorusGeometry(0.3, 0.05, 6, 20), at: [0, 0.96, 0.76], color: 0xb98a3a },
      ]);
      group.add(scatter(bales, matte, [[-300, -190, 27], [-245, -240, 25], [90, -260, 28], [430, -210, 26]].map(([x, z, scale], i) => ({
        at: [x, ground - 2, z], scale, turn: 0.4 - i * 0.25,
      })), true));
      return ({ time, calm }) => {
        if (calm) return;
        craft.position.y = 190 + Math.sin(time * 0.5) * 12;
        craft.position.x = -120 + Math.sin(time * 0.12) * 60;
      };
    },
    castle(group) {
      const wall = 0x5f76a8;
      const roof = 0x37427e;
      const towers = [[-104, 34, 150], [104, 34, 170], [-34, 28, 200], [40, 30, 236]];
      const castle = new THREE.Group();
      castle.add(new THREE.Mesh(merge(THREE, [
        { geo: roundedBox(THREE, 230, 96, 60, 2), at: [0, 48, 0], color: wall },
        ...Array.from({ length: 9 }, (_, i) => ({ geo: roundedBox(THREE, 14, 14, 62, 2), at: [-104 + i * 26, 102, 0], color: wall })),
        ...towers.flatMap(([x, radius, height]) => [
          { geo: new THREE.CylinderGeometry(radius, radius * 1.08, height, 14), at: [x, height / 2, 0], color: wall },
          { geo: new THREE.ConeGeometry(radius * 1.25, 66, 14), at: [x, height + 32, 0], color: roof },
        ]),
      ]), prop));
      const pane = new THREE.PlaneGeometry(9, 17);
      const windows = new THREE.Mesh(merge(THREE, [
        ...towers.flatMap(([x, radius, height]) => [{ geo: pane, at: [x, height - 26, radius + 2] }, { geo: pane, at: [x + 8, height - 66, radius + 2] }]),
        ...[-66, -8, 66].map(x => ({ geo: pane, at: [x, 60, 38] })),
      ]), lit);
      castle.add(windows);
      castle.position.set(-130, ground + 40, -940);
      group.add(castle);
      return () => {};
    },
  };

  function clouds(theme, rand, group) {
    if (!theme.clouds) return [];
    const material = new THREE.MeshStandardMaterial({ color: theme.clouds, vertexColors: true, roughness: 1, emissive: theme.clouds, emissiveIntensity: 0.3, fog: false });
    const shapes = [21, 34, 55].map(seed => cloudShape(random(seed)));
    group.add(wisps(theme, rand));
    return Array.from({ length: 9 }, (_, i) => {
      const cloud = new THREE.Mesh(shapes[i % 3], material);
      cloud.position.set(-1650 + i * 400 + rand() * 150, 310 + rand() * 270, -1500 - rand() * 600);
      const size = 58 + rand() * 48;
      cloud.scale.set(size * (rand() > 0.5 ? 1 : 1.18), size, size);
      group.add(cloud);
      return cloud;
    });
  }

  // Many small bumpy puffs on a flat base, bright on top and shaded underneath.
  function cloudShape(rand) {
    const puffs = [];
    for (let i = 0; i < 24; i += 1) {
      const along = (rand() - 0.5) * 2;
      const crown = 1 - along * along;
      const size = 0.24 + crown * 0.34 * (0.6 + rand() * 0.6);
      puffs.push({ geo: lumpy(3, i * 1.7), at: [along * 1.75, crown * rand() * 0.72 + size * 0.35, (rand() - 0.5) * 0.8], scale: [size * 1.15, size, size] });
    }
    const geometry = merge(THREE, puffs);
    const { position, color } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      const light = 0.66 + 0.34 * Math.min(1, Math.max(0, (y + 0.1) / 0.8));
      color.setXYZ(i, light, light, Math.min(1, light + 0.05));
      if (y < 0) position.setY(i, y * 0.3);
    }
    return geometry;
  }

  const wispTexture = canvasTexture(THREE, 512, 128, (g, w, h) => {
    const rand = random(77);
    for (let i = 0; i < 60; i += 1) {
      const x = 60 + rand() * (w - 120);
      const y = h / 2 + (rand() - 0.5) * h * 0.45;
      const reach = 30 + rand() * 60;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.16);
      const fill = g.createRadialGradient(0, 0, 0, 0, 0, reach);
      fill.addColorStop(0, 'rgba(255,255,255,.2)');
      fill.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fill;
      g.fillRect(-reach, -reach, reach * 2, reach * 2);
      g.restore();
    }
  });

  function wisps(theme, rand) {
    const veil = new THREE.Group();
    const material = new THREE.SpriteMaterial({ map: wispTexture, color: theme.clouds, transparent: true, opacity: 0.7, depthWrite: false, fog: false, toneMapped: false });
    for (let i = 0; i < 6; i += 1) {
      const wisp = new THREE.Sprite(material);
      wisp.position.set(-2100 + i * 850 + rand() * 300, 640 + rand() * 560, -3300);
      wisp.scale.set(1500 + rand() * 700, 230 + rand() * 120, 1);
      veil.add(wisp);
    }
    return veil;
  }

  function stars(rand) {
    const points = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i += 1) points.set([(rand() - 0.5) * 6400, 250 + rand() * 2300, -4300 - rand() * 300], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xe8f0ff, size: 2.2, sizeAttenuation: false, fog: false, toneMapped: false, transparent: true, opacity: 0.85 }));
  }

  function drifters({ kind, color, colors }, rand) {
    const motion = DRIFTS[kind];
    const shape = kind === 'leaf' ? new THREE.CircleGeometry(4.6, 5) : kind === 'rain' ? new THREE.BoxGeometry(0.7, 20, 0.7) : new THREE.SphereGeometry(motion.size, 8, 6);
    const material = kind === 'leaf'
      ? new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 })
      : new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, opacity: motion.opacity || 1 });
    const items = Array.from({ length: motion.count }, () => ({
      x: (rand() - 0.5) * 1200, y: rand(), z: -60 - rand() * 260, speed: 0.6 + rand() * 0.8, phase: rand() * 6.3,
    }));
    const mesh = scatter(shape, material, items.map(() => ({
      at: [0, 0, 0], scale: 1, tint: colors ? colors[Math.floor(rand() * colors.length)] : color,
    })));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return {
      mesh,
      update({ time, calm }) {
        mesh.visible = !calm;
        if (calm) return;
        items.forEach((item, i) => {
          const travel = time * item.speed;
          const wrap = (value, span) => ((value % span) + span) % span;
          if (kind === 'firefly') {
            dummy.position.set(item.x + Math.sin(travel * 0.6 + item.phase) * 50, ground + 24 + item.y * 130 + Math.sin(travel + item.phase) * 16, item.z);
            dummy.scale.setScalar(Math.max(0.05, Math.sin(travel * 2.2 + item.phase)));
          } else {
            const height = wrap(item.y * motion.span + travel * motion.rise, motion.span);
            dummy.position.set(wrap(item.x + 600 + travel * motion.wind, 1200) - 600 + Math.sin(travel + item.phase) * motion.sway, ground + height, item.z);
            dummy.scale.setScalar(1);
          }
          if (motion.upright) dummy.rotation.set(0, 0, -0.09);
          else dummy.rotation.set(travel * 1.4 + item.phase, travel, item.phase);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // Lets a black hole swallow the scenery and puts everything back exactly as it was.
  function swallower(group, keep, sinking) {
    const hole = new THREE.Vector3();
    const place = new THREE.Vector3();
    const size = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    const forward = new THREE.Vector3(0, 0, 1);
    const REBIRTH = 0.9;
    let parts = null;
    let mode = null;
    let clock = 0;
    let duration = 1;

    const gather = () => group.children.filter(object => !keep.has(object)).map((object, i) => {
      const delay = (i * 0.618) % 1;
      if (sinking.has(object)) return { object, y: object.position.y };
      if (!object.isInstancedMesh || object.position.lengthSq()) {
        return { object, delay, position: object.position.clone(), rotation: object.rotation.clone(), scale: object.scale.clone() };
      }
      const base = object.instanceMatrix.array.slice();
      const items = Array.from({ length: object.count }, (_, n) => {
        const item = { position: new THREE.Vector3(), rotation: new THREE.Quaternion(), scale: new THREE.Vector3(), delay: (n * 0.618) % 1 };
        matrix.fromArray(base, n * 16).decompose(item.position, item.rotation, item.scale);
        return item;
      });
      return { object, base, items };
    });

    // How far something has fallen in, from 0 to 1. Things start at different moments.
    const fallen = (k, delay) => Math.min(1, Math.max(0, k * 1.6 - delay * 0.6)) ** 2;
    function spiral(start, t) {
      place.copy(start).sub(hole);
      const [cos, sin] = [Math.cos(t * 3.4), Math.sin(t * 3.4)];
      return place.set(place.x * cos - place.y * sin, place.x * sin + place.y * cos, place.z).multiplyScalar(1 - t).add(hole);
    }

    function pose(k) {
      parts.forEach(({ object, y, items, delay, position, rotation, scale }) => {
        if (y !== undefined) {
          object.position.y = y - 800 * k * k;
        } else if (items) {
          items.forEach((item, n) => {
            const t = fallen(k, item.delay);
            turn.setFromAxisAngle(forward, t * 7).multiply(item.rotation);
            object.setMatrixAt(n, matrix.compose(spiral(item.position, t), turn, size.copy(item.scale).multiplyScalar(Math.max(0.001, 1 - t))));
          });
          object.instanceMatrix.needsUpdate = true;
        } else {
          const t = fallen(k, delay);
          object.position.copy(spiral(position, t));
          object.rotation.set(rotation.x, rotation.y, rotation.z + t * 5);
          object.scale.copy(scale).multiplyScalar(Math.max(0.001, 1 - t));
        }
      });
    }

    function restore() {
      if (!parts) return;
      parts.forEach(({ object, y, base, position, rotation, scale }) => {
        if (y !== undefined) object.position.y = y;
        else if (base) {
          object.instanceMatrix.array.set(base);
          object.instanceMatrix.needsUpdate = true;
        } else {
          object.position.copy(position);
          object.rotation.copy(rotation);
          object.scale.copy(scale);
        }
      });
      parts = null;
      mode = null;
    }

    return {
      restore,
      begin(x, y, time) {
        restore();
        hole.set(x, y, -40);
        parts = gather();
        mode = 'fall';
        clock = 0;
        duration = time;
      },
      rebirth() {
        if (!parts) return;
        mode = 'rise';
        clock = 0;
      },
      // True while the scenery is out of place, so nothing else should move it.
      update(step) {
        if (!parts) return false;
        clock += step;
        if (mode === 'fall') pose(Math.min(1, clock / duration));
        else if (clock < REBIRTH) pose((1 - clock / REBIRTH) ** 2);
        else restore();
        return Boolean(parts);
      },
    };
  }

  function sunDisc([x, y, color, size]) {
    const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    disc.position.set(x, y, -4000);
    disc.scale.setScalar(size * 2.2);
    return disc;
  }

  function build(theme, seed) {
    const rand = random(100 + seed);
    const group = new THREE.Group();
    group.add(skyDome(theme.sky), field(theme, rand));
    if (theme.sun.disc) group.add(sunDisc(theme.sun.disc));
    if (theme.stars) group.add(stars(rand));
    if (theme.sea) {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 5200), new THREE.MeshStandardMaterial({ color: theme.sea, roughness: 0.22 }));
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, ground + 14, -3150);
      group.add(sea);
    }

    const heights = theme.heights || [120, 270, 560];
    const ridges = [[-430, 0.4], [-950, 2.1], [-1700, 4.4]].map(([z, phase], i) => (heights[i] ? ridge(theme.hills[i], z, heights[i], seed + phase) : null));
    ridges.forEach(item => { if (item) group.add(item.mesh); });
    const trees = [];
    const [treeSize, treeSpread] = theme.treeSize || [theme.tree === 'pine' ? 74 : 68, 52];
    const treeCount = theme.treeCount || 88;
    const front = Math.round(treeCount * 0.48);
    for (let i = 0; i < treeCount; i += 1) {
      const back = i >= front;
      const x = (rand() - 0.5) * (back ? 2700 : 1900);
      const near = !back && Math.abs(x + 150) < 130;
      const row = ridges[back ? 1 : 0];
      const depth = rand();
      if (near || !row || (theme.sea && back)) continue;
      trees.push({
        at: row.at(x, theme.sea ? depth * 0.22 : 0.12 + depth * 0.8), scale: treeSize + rand() * treeSpread, turn: theme.tree === 'tower' ? 0 : rand() * 6,
        tint: theme.leaves[Math.floor(rand() * theme.leaves.length)],
      });
    }
    const trunk = theme.goldTrees ? gold : theme.tree === 'crystal' || theme.tree === 'gemtree' ? gloss : foliage;
    group.add(scatter(scenery.tree(theme.tree) || treeShape(theme.tree), trunk, trees));
    const lights = scenery.treeLights(theme.tree);
    if (lights) group.add(scatter(lights, glowing, trees.map(tree => ({ ...tree, tint: 0xffffff }))));
    plants(theme, rand, group, ridges[0]);
    const landmark = LANDMARKS[theme.landmark](group, rand);
    const sky = clouds(theme, rand, group);
    const drift = drifters(theme.drift, rand);
    group.add(drift.mesh);
    scene.add(group);
    const fixed = new Set([group.children[0], group.children[1], drift.mesh, ...group.children.filter(node => node.isPoints)]);
    const sinking = new Set([...ridges.filter(Boolean).map(item => item.mesh), ...group.children.filter(node => node.material === grass || (node.geometry && node.geometry.type === 'PlaneGeometry' && node.position.z === -3150))]);
    const abyss = swallower(group, fixed, sinking);
    const reflections = environment(theme);
    return {
      group, environment: reflections.texture, abyss,
      dispose() {
        scene.remove(group);
        reflections.dispose();
        group.traverse(node => {
          if (node.geometry && !node.isSprite) node.geometry.dispose();
          if (node.isInstancedMesh) node.dispose();
          if (node.material && !shared.has(node.material)) node.material.dispose();
        });
      },
      update(context) {
        if (!context.calm) breeze.value = context.time;
        drift.update(context);
        if (abyss.update(context.step)) {
          drift.mesh.visible = false;
          return;
        }
        landmark(context);
        if (context.calm) return;
        sky.forEach((cloud, i) => {
          cloud.position.x += context.step * (7 + i);
          if (cloud.position.x > 1900) cloud.position.x = -1900;
        });
      },
    };
  }

  return {
    show(index) {
      const theme = THEMES[index];
      // The most recently shown settings stay in memory; older ones are rebuilt when needed.
      const current = built.get(index) || build(theme, index);
      built.delete(index);
      built.set(index, current);
      [...built.keys()].slice(0, -KEEP_BUILT).forEach(key => {
        built.get(key).dispose();
        built.delete(key);
      });
      built.forEach((item, key) => { item.group.visible = key === index; });
      active = current;
      sun.color.set(theme.sun.color);
      sun.intensity = theme.sun.power;
      sun.position.set(...theme.sun.at);
      rim.color.set(theme.rim[0]);
      rim.intensity = theme.rim[1];
      hemisphere.color.set(theme.hemisphere[0]);
      hemisphere.groundColor.set(theme.hemisphere[1]);
      hemisphere.intensity = theme.hemisphere[2];
      scene.fog.color.set(theme.fog[0]);
      scene.fog.near = theme.fog[1];
      scene.fog.far = theme.fog[2];
      scene.environment = active.environment;
      scene.environmentIntensity = theme.environment;
      renderer.toneMappingExposure = theme.exposure;
    },
    update(context) { if (active) active.update(context); },
    devour(x, y, time) { if (active) active.abyss.begin(x, y, time); },
    rebirth() { if (active) active.abyss.rebirth(); },
    restore() { if (active) active.abyss.restore(); },
  };
}
