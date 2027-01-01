// Trees, bushes, flowers and rocks standing on the island's top surface. They are instanced, sway in the wind,
// and tumble away when the ground under them is blown out.
import * as THREE from '#render/three';
import { merge, random } from '#render/shapes3d';
import { solidAt, surfaceBelow } from '#sim/terrain';

const blob = new THREE.IcosahedronGeometry(1, 1);
const trunk = new THREE.CylinderGeometry(0.7, 1, 1, 7, 1);
const cone = new THREE.ConeGeometry(1, 1, 8, 1);
const stem = new THREE.CylinderGeometry(0.5, 0.5, 1, 4, 1);
const sphere = new THREE.SphereGeometry(1, 8, 6);
const box = new THREE.BoxGeometry(1, 1, 1);

const tint = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

// Each builder returns merged geometry with its base at y = 0 and the vertical extent near 1 unit * size.
const KINDS = {
  birch: theme => {
    const leaves = theme.scenery.leaf;
    const parts = [{ geo: trunk, at: [0, 22, 0], scale: [2.1, 44, 2.1], color: theme.scenery.bark }];
    for (const [y, r] of [[28, 1], [36, 0.55]]) parts.push({ geo: stem, at: [0, y, 0], scale: [2.3 * r, 1.5, 2.3 * r], color: 0x2c2a28 });
    [[0, 56, 0, 15, 17], [-9, 47, 3, 11, 11], [9, 49, -2, 11.5, 11], [1, 66, 1, 9, 9]].forEach(([x, y, z, rx, ry], i) => {
      parts.push({ geo: blob, at: [x, y, z], scale: [rx, ry, rx], color: leaves[i % leaves.length] });
    });
    return merge(parts);
  },
  oak: theme => {
    const leaves = theme.scenery.leaf;
    const parts = [{ geo: trunk, at: [0, 14, 0], scale: [6, 30, 6], color: theme.scenery.trunk }];
    parts.push({ geo: trunk, at: [-7, 30, 0], scale: [2.4, 16, 2.4], color: theme.scenery.trunk, rot: [0, 0, 0.7] });
    [[0, 44, 0, 25, 19], [-16, 38, 4, 15, 12], [16, 39, -3, 16, 12], [6, 56, 2, 14, 11], [-8, 54, -4, 13, 10]].forEach(([x, y, z, rx, ry], i) => {
      parts.push({ geo: blob, at: [x, y, z], scale: [rx, ry, rx * 0.9], color: leaves[(i + 1) % leaves.length] });
    });
    return merge(parts);
  },
  bush: theme => {
    const leaves = theme.scenery.leaf;
    return merge([[0, 6, 0, 9, 6.5], [-8, 4, 3, 6.5, 5], [8, 4, -2, 7, 5.2], [2, 9, -3, 5.5, 4.5]].map(([x, y, z, rx, ry], i) => ({ geo: blob, at: [x, y, z], scale: [rx, ry, rx], color: leaves[i % leaves.length] })));
  },
  flowers: theme => {
    const colors = theme.scenery.flowers;
    const parts = [];
    [[-5, 0.3, 9], [0, -0.1, 12], [5, 0.2, 8], [-2.5, -0.5, 6], [3, 0.4, 10]].forEach(([x, z, h], i) => {
      parts.push({ geo: stem, at: [x, h / 2, z], scale: [0.5, h, 0.5], color: 0x4a9a3a });
      parts.push({ geo: sphere, at: [x, h + 0.8, z], scale: [2.1, 1.7, 2.1], color: colors[i % colors.length] });
      parts.push({ geo: sphere, at: [x, h + 1.1, z], scale: [0.9, 0.9, 0.9], color: 0xffe66a });
    });
    return merge(parts);
  },
  rock: theme => merge([
    { geo: blob, at: [0, 3.2, 0], scale: [7, 5, 5.5], color: theme.scenery.rock },
    { geo: blob, at: [6, 2, 2], scale: [4.4, 3.2, 3.6], color: tint(theme.scenery.rock, 0.86) },
  ]),
  tuft: theme => merge([-3, -1.5, 0, 1.5, 3].map((x, i) => ({
    geo: cone, at: [x, 3.2, (i % 2) - 0.5], scale: [0.9, 6.4 + (i % 3), 0.7], color: tint(theme.scenery.leaf[0], 0.8 + 0.12 * (i % 3)), rot: [0, 0, (x / 3) * 0.35],
  }))),
};

const cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
const cyl5 = new THREE.CylinderGeometry(0.55, 1, 1, 5, 1);
const disc = new THREE.CylinderGeometry(1, 1, 1, 14, 1);

Object.assign(KINDS, {
  pine: theme => {
    const leaves = theme.scenery.leaf;
    const parts = [{ geo: trunk, at: [0, 9, 0], scale: [2.6, 18, 2.6], color: theme.scenery.trunk }];
    [[18, 21, 36], [34, 17, 30], [50, 13, 26], [64, 9, 20]].forEach(([y, r, h], i) => {
      parts.push({ geo: cone, at: [0, y + h / 2 - 6, 0], scale: [r, h, r], color: leaves[i % leaves.length] });
    });
    return merge(parts);
  },
  snowpine: theme => {
    const parts = [{ geo: trunk, at: [0, 8, 0], scale: [2.4, 16, 2.4], color: theme.scenery.trunk }];
    [[16, 19, 34], [31, 15, 28], [45, 11, 24], [58, 7, 18]].forEach(([y, r, h], i) => {
      parts.push({ geo: cone, at: [0, y + h / 2 - 5, 0], scale: [r, h, r], color: 0x3c6a68 });
      parts.push({ geo: cone, at: [0, y + h / 2 - 3, 0], scale: [r * 0.86, h * 0.86, r * 0.86], color: i % 2 ? 0xe8f4ff : 0xffffff });
    });
    return merge(parts);
  },
  mushroom: theme => {
    const parts = [];
    [[0, 0, 1], [8, 3, 0.6], [-6, -2, 0.7]].forEach(([x, z, k]) => {
      parts.push({ geo: trunk, at: [x, 4 * k, z], scale: [2.4 * k, 8 * k, 2.4 * k], color: 0xf0e8d0 });
      parts.push({ geo: sphere, at: [x, 9 * k, z], scale: [6.4 * k, 3.6 * k, 6.4 * k], color: theme.scenery.flowers[0] });
      for (const [dx, dz] of [[2, 1], [-2, 2], [0, -3]]) parts.push({ geo: sphere, at: [x + dx * k, 11.2 * k, z + dz * k], scale: [1.1 * k, 0.6 * k, 1.1 * k], color: 0xffffff });
    });
    return merge(parts);
  },
  fern: theme => merge([-70, -35, 0, 35, 70].map((deg, i) => ({
    geo: cone, at: [Math.sin((deg * Math.PI) / 180) * 3, 5, Math.cos((deg * Math.PI) / 180) * 1.5 * (i % 2 ? 1 : -1)], scale: [1.4, 12, 0.5],
    rot: [0, 0, (-deg * Math.PI) / 180 * 0.55], color: tint(theme.scenery.leaf[i % theme.scenery.leaf.length], 1.25),
  }))),
  log: theme => merge([
    { geo: trunk, at: [0, 3.4, 0], scale: [3.4, 30, 3.4], rot: [0, 0, Math.PI / 2], color: theme.scenery.trunk },
    { geo: disc, at: [15, 3.4, 0], scale: [3, 0.3, 3], rot: [0, 0, Math.PI / 2], color: 0xe0c090 },
    { geo: blob, at: [-5, 7, 0], scale: [5, 2.2, 3.2], color: 0x5a8a3a },
  ]),
  cactus: theme => {
    const green = theme.scenery.leaf[1];
    return merge([
      { geo: trunk, at: [0, 17, 0], scale: [4.4, 34, 4.4], color: green },
      { geo: sphere, at: [0, 34, 0], scale: [4.2, 4.2, 4.2], color: green },
      { geo: trunk, at: [-8, 20, 0], scale: [2.4, 12, 2.4], rot: [0, 0, 1.45], color: green },
      { geo: trunk, at: [-12.5, 25, 0], scale: [2.4, 12, 2.4], color: green },
      { geo: sphere, at: [-12.5, 31, 0], scale: [2.4, 2.4, 2.4], color: green },
      { geo: trunk, at: [8, 14, 0], scale: [2.4, 10, 2.4], rot: [0, 0, -1.45], color: green },
      { geo: trunk, at: [12.2, 19, 0], scale: [2.4, 10, 2.4], color: green },
      { geo: sphere, at: [12.2, 24, 0], scale: [2.4, 2.4, 2.4], color: green },
    ]);
  },
  palm: theme => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push({ geo: trunk, at: [i * 1.4, i * 9 + 5, 0], scale: [3 - i * 0.2, 11, 3 - i * 0.2], rot: [0, 0, -0.09 * i], color: theme.scenery.trunk });
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      parts.push({ geo: cone, at: [8 + Math.cos(angle) * 10, 55 - Math.abs(Math.sin(angle)) * 6, Math.sin(angle) * 10], scale: [2.6, 22, 0.8], rot: [Math.sin(angle) * 1.1, 0, -Math.cos(angle) * 1.1 - 1.57 * 0 + 1.0 * Math.cos(angle)], color: theme.scenery.leaf[i % 2] });
    }
    parts.push({ geo: sphere, at: [8, 52, 0], scale: [3, 3, 3], color: 0x7a4a2a });
    return merge(parts);
  },
  skull: theme => merge([
    { geo: sphere, at: [0, 4, 0], scale: [4.5, 3.6, 3.4], color: 0xf2ecdc },
    { geo: cone, at: [-5.4, 7.2, 0], scale: [1, 5, 1], rot: [0, 0, 0.9], color: 0xe8e0cc },
    { geo: cone, at: [5.4, 7.2, 0], scale: [1, 5, 1], rot: [0, 0, -0.9], color: 0xe8e0cc },
    { geo: sphere, at: [-1.8, 4.4, 3], scale: [1, 1.2, 0.6], color: 0x2a2018 },
    { geo: sphere, at: [1.8, 4.4, 3], scale: [1, 1.2, 0.6], color: 0x2a2018 },
  ]),
  crystal: theme => merge([[0, 0, 22, 4.4], [-7, 2, 14, 3.4], [7, -1, 16, 3.6], [3, 4, 9, 2.8], [-3, -4, 11, 3]].map(([x, z, h, r], i) => ({
    geo: cyl5, at: [x, h / 2, z], scale: [r, h, r], rot: [0, i * 1.1, (x / 20) * 0.6], color: i % 2 ? 0xbfeaff : 0x8fd8ff,
  }))),
  snowman: () => merge([
    { geo: sphere, at: [0, 6, 0], scale: [6.6, 6.2, 6.4], color: 0xf8fcff },
    { geo: sphere, at: [0, 15.2, 0], scale: [4.8, 4.6, 4.8], color: 0xf8fcff },
    { geo: sphere, at: [0, 22, 0], scale: [3.5, 3.4, 3.5], color: 0xf8fcff },
    { geo: cone, at: [3.6, 22, 3], scale: [0.7, 4.4, 0.7], rot: [0, 0, -1.57], color: 0xff8a2a },
    { geo: cyl6, at: [0, 25.6, 0], scale: [2.8, 3.6, 2.8], color: 0x2a2e3a },
    { geo: cyl6, at: [0, 24, 0], scale: [4.2, 0.6, 4.2], color: 0x2a2e3a },
    { geo: sphere, at: [-1.2, 23, 3], scale: [0.55, 0.55, 0.55], color: 0x1a1a1a },
    { geo: sphere, at: [1.2, 23, 3], scale: [0.55, 0.55, 0.55], color: 0x1a1a1a },
  ]),
  basalt: theme => merge([[0, 0, 40, 6], [-9, 3, 26, 5.4], [9, -3, 32, 5.6], [18, 2, 18, 4.8], [-18, -2, 20, 5]].map(([x, z, h, r], i) => ({
    geo: cyl6, at: [x, h / 2, z], scale: [r, h, r], rot: [0, i, 0], color: i % 2 ? 0x34302e : 0x433d3a,
  })).concat([{ geo: cyl6, at: [0, 40.4, 0], scale: [5.2, 0.8, 5.2], color: 0xff7a2a }])),
  deadtree: theme => merge([
    { geo: trunk, at: [0, 16, 0], scale: [3.6, 32, 3.6], color: theme.scenery.trunk },
    { geo: trunk, at: [-7, 28, 0], scale: [1.6, 16, 1.6], rot: [0, 0, 0.9], color: theme.scenery.trunk },
    { geo: trunk, at: [8, 33, 0], scale: [1.4, 14, 1.4], rot: [0, 0, -0.8], color: theme.scenery.trunk },
    { geo: trunk, at: [-12, 36, 0], scale: [1, 8, 1], rot: [0, 0, 0.2], color: theme.scenery.trunk },
  ]),
  lavarock: theme => merge([
    { geo: blob, at: [0, 5, 0], scale: [9, 6, 7], color: 0x2c2420 },
    { geo: blob, at: [0, 3.4, 4], scale: [6, 3, 3], color: 0xff6a24 },
    { geo: blob, at: [8, 2.6, -1], scale: [5, 3.6, 4.2], color: 0x3a302a },
  ]),
  moonrock: theme => merge([
    { geo: blob, at: [0, 6, 0], scale: [11, 8, 8], color: theme.scenery.rock },
    { geo: blob, at: [10, 3.4, 3], scale: [6, 4.6, 5], color: tint(theme.scenery.rock, 0.82) },
    { geo: blob, at: [-9, 3, -2], scale: [5, 3.8, 4.2], color: tint(theme.scenery.rock, 1.12) },
  ]),
  dome: theme => merge([
    { geo: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), at: [0, 0, 0], scale: [22, 18, 22], color: 0xe6ecf4 },
    { geo: disc, at: [0, 1, 0], scale: [24, 2, 24], color: 0x6a7280 },
    { geo: box, at: [0, 6, 20], scale: [8, 12, 2], color: 0x2a3446 },
    { geo: box, at: [-10, 10, 18], scale: [5, 3, 1], color: 0x6ae0ff },
    { geo: box, at: [10, 10, 18], scale: [5, 3, 1], color: 0x6ae0ff },
  ]),
  antenna: theme => merge([
    { geo: stem, at: [0, 15, 0], scale: [1.4, 30, 1.4], color: 0xc8ced8 },
    { geo: new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), at: [3, 28, 0], scale: [8, 4, 8], rot: [0, 0, -1.0], color: 0xe6ecf4 },
    { geo: sphere, at: [0, 31, 0], scale: [1.6, 1.6, 1.6], color: 0xff4a4a },
  ]),
  flag: theme => merge([
    { geo: stem, at: [0, 14, 0], scale: [0.7, 28, 0.7], color: 0xd8dce4 },
    { geo: box, at: [6, 24, 0], scale: [12, 7, 0.4], color: 0x4a9aff },
    { geo: box, at: [6, 24.5, 0.1], scale: [4, 3, 0.4], color: 0xffffff },
  ]),
});

const SIZE = {
  birch: [0.8, 1.25], oak: [0.75, 1.2], bush: [0.8, 1.4], flowers: [0.8, 1.4], rock: [0.7, 1.7], tuft: [0.8, 1.4],
  pine: [0.8, 1.3], snowpine: [0.8, 1.25], mushroom: [0.8, 1.3], fern: [0.9, 1.5], log: [0.8, 1.2], cactus: [0.7, 1.2],
  palm: [0.8, 1.1], skull: [0.9, 1.2], crystal: [0.7, 1.5], snowman: [0.9, 1.1], basalt: [0.7, 1.3], deadtree: [0.8, 1.2],
  lavarock: [0.8, 1.5], moonrock: [0.7, 1.6], dome: [0.9, 1.1], antenna: [0.9, 1.2], flag: [1, 1],
};
const DEPTH = {
  birch: [-100, -8], oak: [-100, -12], bush: [-95, 6], flowers: [-60, 14], rock: [-90, 10], tuft: [-70, 14],
  pine: [-100, -8], snowpine: [-100, -8], mushroom: [-70, 10], fern: [-80, 12], log: [-60, 0], cactus: [-95, -6],
  palm: [-95, -10], skull: [-30, 12], crystal: [-80, 6], snowman: [-60, -4], basalt: [-100, -10], deadtree: [-100, -10],
  lavarock: [-90, 6], moonrock: [-90, 6], dome: [-80, -40], antenna: [-80, -20], flag: [-30, -10],
};
const SLOPE = { rock: 22, moonrock: 22, lavarock: 22, dome: 5, flag: 6, antenna: 8, basalt: 24, crystal: 20 };

const ROCKY = new Set(['rock', 'moonrock', 'lavarock', 'basalt', 'dome', 'crystal', 'skull', 'log', 'snowman']);

export function createScenery({ scene, theme }) {
  const root = new THREE.Group();
  scene.add(root);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true });
  const meshes = new Map();
  let props = [];
  let falling = [];
  let waterY = 760;
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();

  function ensureKind(kind, count) {
    let entry = meshes.get(kind);
    if (!entry || entry.capacity < count) {
      if (entry) {
        root.remove(entry.mesh);
        entry.mesh.dispose();
      }
      const geometry = entry?.geometry ?? KINDS[kind](theme);
      const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      root.add(mesh);
      entry = { mesh, geometry, capacity: Math.max(1, count) };
      meshes.set(kind, entry);
    }
    return entry;
  }

  function place(terrain, seed, waterLevel) {
    const rand = random(seed * 977 + 13);
    const found = [];
    for (let x = 24; x < terrain.w - 24; x += 7) {
      for (const [kind, weight] of Object.entries(theme.props)) {
        if (rand() > weight * 0.26 || !KINDS[kind]) continue;
        const ground = surfaceBelow(terrain, x + rand() * 6, 0, waterLevel - 16);
        if (ground < 0 || ground < 6) continue;
        const left = surfaceBelow(terrain, x - 7, Math.max(0, ground - 14), ground + 14);
        const right = surfaceBelow(terrain, x + 7, Math.max(0, ground - 14), ground + 14);
        if (left < 0 || right < 0 || Math.abs(left - right) > (SLOPE[kind] ?? 10)) continue;
        const [low, high] = SIZE[kind];
        const [near, far] = DEPTH[kind];
        found.push({
          kind, x: x + rand() * 5, y: ground + 1, z: near + rand() * (far - near), yaw: rand() * Math.PI * 2, size: low + rand() * (high - low),
          tone: 0.86 + rand() * 0.28, phase: rand() * 6.28, alive: true,
        });
      }
    }
    return found;
  }

  function writeInstance(prop, index, entry, sway) {
    euler.set(0, prop.yaw, sway);
    quaternion.setFromEuler(euler);
    position.set(prop.x, -prop.y, prop.z);
    scale.setScalar(prop.size);
    matrix.compose(position, quaternion, scale);
    entry.mesh.setMatrixAt(index, matrix);
  }

  function rebuild() {
    const byKind = new Map();
    for (const prop of props) {
      if (!byKind.has(prop.kind)) byKind.set(prop.kind, []);
      byKind.get(prop.kind).push(prop);
    }
    for (const [kind, list] of byKind) {
      const entry = ensureKind(kind, list.length);
      list.forEach((prop, i) => {
        prop.index = i;
        prop.entry = entry;
        color.setScalar(prop.tone);
        entry.mesh.setColorAt(i, color);
        writeInstance(prop, i, entry, 0);
      });
      entry.mesh.count = list.length;
      entry.mesh.instanceMatrix.needsUpdate = true;
      if (entry.mesh.instanceColor) entry.mesh.instanceColor.needsUpdate = true;
    }
    for (const [kind, entry] of meshes) if (!byKind.has(kind)) entry.mesh.count = 0;
  }

  return {
    build(match) {
      waterY = match.waterY;
      props = place(match.terrain, match.config.seed ?? 1, match.waterY);
      falling = [];
      rebuild();
    },
    // Called after the ground changed: anything left hanging in the air falls.
    sync(terrain, dirty) {
      if (!dirty) return;
      for (const prop of props) {
        if (!prop.alive || prop.x < dirty.x0 - 12 || prop.x > dirty.x1 + 12) continue;
        if (!solidAt(terrain, prop.x, prop.y + 2) && !solidAt(terrain, prop.x - 3, prop.y + 2) && !solidAt(terrain, prop.x + 3, prop.y + 2)) {
          prop.alive = false;
          falling.push({ prop, vy: -20 - Math.random() * 40, vx: (Math.random() - 0.5) * 60, spin: (Math.random() - 0.5) * 3, age: 0, rot: 0 });
        }
      }
    },
    update(dt, time, wind) {
      const gust = 0.018 + Math.min(0.03, Math.abs(wind) * 0.006);
      const touched = new Set();
      for (const prop of props) {
        if (!prop.alive || !prop.entry || ROCKY.has(prop.kind)) continue;
        writeInstance(prop, prop.index, prop.entry, Math.sin(time * 1.5 + prop.phase) * gust);
        touched.add(prop.entry);
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        f.age += dt;
        f.vy += 520 * dt;
        f.prop.y += f.vy * dt;
        f.prop.x += f.vx * dt;
        f.rot += f.spin * dt;
        writeInstance(f.prop, f.prop.index, f.prop.entry, f.rot);
        touched.add(f.prop.entry);
        if (f.prop.y > waterY + 40 || f.age > 5) {
          f.prop.size = 0;
          writeInstance(f.prop, f.prop.index, f.prop.entry, 0);
          falling.splice(i, 1);
        }
      }
      for (const entry of touched) entry.mesh.instanceMatrix.needsUpdate = true;
    },
    setTheme(next) {
      theme = next;
    },
    dispose() {
      for (const entry of meshes.values()) {
        entry.mesh.dispose();
        entry.geometry.dispose();
      }
      material.dispose();
      scene.remove(root);
    },
  };
}
