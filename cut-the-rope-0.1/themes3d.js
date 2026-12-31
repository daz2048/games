/* The six worlds: sky, scenery, lights and ambient life behind the play plane. */
import { GROUND_Y, glowTexture } from './models3d.js?v=1';

const random = seed => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

export const THEMES = [
  { sky: ['#4aa8f0', '#bfe8ff', '#e8f8ff'], fog: '#cfeeff', hill: ['#8fd068', '#6cbc4c', '#55a83e'], ground: '#5aa63c', sun: '#fff6d8', hemi: ['#dff2ff', '#5a7a34'], light: 2.6 },
  { sky: ['#5ab0a8', '#bfe6cc', '#eef8da'], fog: '#b8dcc4', hill: ['#4f9a68', '#3a8252', '#2c6c42'], ground: '#3f7034', sun: '#fff2c0', hemi: ['#d8f0e0', '#3a5a2a'], light: 2.4 },
  { sky: ['#c86a5a', '#ffb878', '#ffe6b0'], fog: '#f2c890', hill: ['#8a9a50', '#74863c', '#5c7030'], ground: '#566e32', sun: '#ffd8a0', hemi: ['#ffe8c8', '#4a5a30'], light: 2.6 },
  { sky: ['#070c2c', '#1c2660', '#4a4a90'], fog: '#222c60', hill: ['#243060', '#1c2a50', '#18303c'], ground: '#1e3a34', sun: '#b8c8ff', hemi: ['#8898e0', '#18281c'], light: 1.9 },
  { sky: ['#7aa6dc', '#c4dcf6', '#f4f9ff'], fog: '#dcebfa', hill: ['#dbe8fa', '#e8f1fd', '#f4f8ff'], ground: '#f2f7ff', sun: '#fff0e0', hemi: ['#e8f2ff', '#8a9ab8'], light: 2.2 },
  { sky: ['#1c0c40', '#5a2a84', '#c05a9a'], fog: '#5a3478', hill: ['#4a3484', '#362868', '#2a2458'], ground: '#1f3e50', sun: '#e8c0ff', hemi: ['#c0a0ff', '#203848'], light: 2.1 },
];

export function createThemes(kit, { scene, sun, hemisphere }) {
  const { THREE, ball, box, rod, cone, at, group, material, geometry, texture } = kit;
  let current = null;
  const skies = new Map();

  // One sky per world, kept for the life of the view.
  function skyTexture(theme) {
    if (!skies.has(theme)) {
      skies.set(theme, texture(256, (ctx, size) => {
        const fill = ctx.createLinearGradient(0, 0, 0, size);
        theme.sky.forEach((color, i) => fill.addColorStop(i / (theme.sky.length - 1) * 0.8, color));
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, size, size);
      }));
    }
    return skies.get(theme);
  }

  const still = object => {
    object.traverse(child => {
      child.castShadow = false;
      child.receiveShadow = false;
    });
    return object;
  };

  function pine(x, z, h, color, snow) {
    const tree = group(at(rod('#5a3a22', h * 0.05, h * 0.3), 0, h * 0.12, 0));
    for (let k = 0; k < 3; k += 1) {
      tree.add(at(cone(color, h * (0.3 - k * 0.06), h * 0.36), 0, h * (0.36 + k * 0.2), 0));
      if (snow) tree.add(at(cone('#ffffff', h * (0.14 - k * 0.025), h * 0.14), 0, h * (0.475 + k * 0.2), 0));
    }
    return at(tree, x, GROUND_Y - 8, z);
  }

  function oak(x, z, h, colors, next) {
    const tree = group(at(rod('#7a4e2c', h * 0.07, h * 0.6, {}, 0.7), 0, h * 0.28, 0));
    for (let k = 0; k < 6; k += 1) {
      const r = h * (0.17 + next() * 0.1);
      tree.add(at(ball(colors[k % colors.length], r), (next() - 0.5) * h * 0.5, h * (0.62 + next() * 0.3), (next() - 0.5) * h * 0.3));
    }
    return at(tree, x, GROUND_Y - 8, z);
  }

  function hills(theme, next) {
    const result = group();
    [[-1150, 330, 190], [-780, 270, 150], [-470, 200, 100]].forEach(([z, radius, height], layer) => {
      for (let i = 0; i < 5; i += 1) {
        const x = -1000 + i * 500 + (next() - 0.5) * 260;
        result.add(at(ball(theme.hill[layer], radius, height * (0.7 + next() * 0.7), 120), x, GROUND_Y - 30, z));
      }
    });
    return result;
  }

  // Flowers, tufts and pebbles in one draw call each.
  function scatter(geo, colors, count, next, place) {
    const items = new THREE.InstancedMesh(geo, material('#ffffff'), count);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const color = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const { position, scale, turn = 0 } = place(next, i);
      quaternion.setFromEuler(new THREE.Euler(0, 0, turn));
      matrix.compose(new THREE.Vector3(...position), quaternion, new THREE.Vector3(...scale));
      items.setMatrixAt(i, matrix);
      items.setColorAt(i, color.set(colors[i % colors.length]));
    }
    return items;
  }

  const spread = (next, y, near = 90, far = -300) => [(next() - 0.5) * 1150, y, near + (far - near) * next()];

  function points(count, color, size, next, place, additive) {
    const positions = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i += 1) {
      const position = place(next, i);
      positions.set(position, i * 3);
      seeds.push({ x: position[0], y: position[1], z: position[2], phase: next() * 10, speed: 0.4 + next() });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color, size, map: glowTexture(kit), transparent: true, depthWrite: false, sizeAttenuation: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const cloud = new THREE.Points(geo, mat);
    cloud.frustumCulled = false;
    return { cloud, geo, mat, seeds };
  }

  // Butterflies and dragonflies: two flapping wings.
  function flier(color, wide) {
    const root = group();
    const wings = [-1, 1].map(side => {
      const wing = group(at(ball(color, wide ? 13 : 9, wide ? 3 : 8, 1.5), side * (wide ? 12 : 8), 0, 0));
      root.add(wing);
      return wing;
    });
    root.add(ball('#2a1c14', 2, wide ? 9 : 7, 2));
    return { root, wings };
  }

  function cloudModel(x, y, z, size, color = '#ffffff') {
    const puffs = group();
    [[0, 0, 1], [-0.9, -0.2, 0.7], [0.9, -0.2, 0.75], [0.4, 0.35, 0.65]].forEach(([dx, dy, r]) => {
      puffs.add(at(ball(color, size * r, size * r * 0.7, size * r * 0.5, { roughness: 1, emissive: color, emissiveIntensity: 0.35 }), dx * size, dy * size, 0));
    });
    return at(puffs, x, y, z);
  }

  function build(index) {
    const theme = THEMES[index];
    const next = random(index * 977 + 41);
    const root = group();
    const owned = [];
    const fliers = [];
    const clouds = [];
    const ambient = [];

    scene.background = skyTexture(theme);
    scene.fog = new THREE.Fog(theme.fog, 1500, 3400);
    sun.color.set(theme.sun);
    sun.intensity = theme.light;
    hemisphere.color.set(theme.hemi[0]);
    hemisphere.groundColor.set(theme.hemi[1]);

    const floor = box(theme.ground, 3200, 60, 1500);
    floor.castShadow = false;
    root.add(at(floor, 0, GROUND_Y - 30, -650));
    root.add(still(hills(theme, next)));

    if (index < 3 || index === 4) {
      for (let i = 0; i < 4; i += 1) {
        const c = cloudModel((next() - 0.5) * 1200, 120 + next() * 160, -900 - next() * 200, 40 + next() * 30, index === 2 ? '#ffd8b8' : '#ffffff');
        clouds.push({ object: still(c), speed: 4 + next() * 7 });
        root.add(c);
      }
    }
    if (index === 0 || index === 1 || index === 2) {
      const disc = ball('#fff3b0', 62, 62, 10, { basic: true, fog: false });
      root.add(at(disc, index === 2 ? -420 : 520, index === 2 ? -60 : 260, -1300));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(kit), color: '#fff3b0', transparent: true, depthWrite: false, opacity: 0.8, fog: false }));
      glow.scale.set(380, 380, 1);
      glow.position.copy(disc.position);
      owned.push(glow.material);
      root.add(glow);
    }
    if (index === 3 || index === 5) {
      const stars = points(260, '#ffffff', 11, next, () => [(next() - 0.5) * 2600, -40 + next() * 620, -1350], true);
      stars.mat.fog = false;
      root.add(stars.cloud);
      owned.push(stars.geo, stars.mat);
      ambient.push({ ...stars, mode: 'twinkle' });
      const moon = ball('#f8f2d0', 46, 46, 20, { emissive: '#d8d0a0', emissiveIntensity: 0.7, fog: false });
      root.add(at(moon, 470, 240, -1200));
    }

    if (index === 0) {
      for (const x of [-560, -430, 450, 590]) root.add(still(oak(x, -300 - next() * 100, 150 + next() * 60, ['#4f9a38', '#66b448', '#3f8630'], next)));
      root.add(scatter(geometry('petal', () => new THREE.SphereGeometry(1, 8, 6)), ['#ffffff', '#ffd23d', '#ff7aa8', '#8ab8ff'], 150, next, () => {
        const s = 3.5 + next() * 3;
        return { position: spread(next, GROUND_Y + 5), scale: [s, s * 0.7, s] };
      }));
      for (let i = 0; i < 4; i += 1) {
        const f = flier(['#ff8ac0', '#ffd23d', '#8ab8ff', '#ff9a4a'][i], false);
        fliers.push({ ...f, x: -380 + i * 250, y: -40 + next() * 160, z: -90 - next() * 80, r: 40 + next() * 60, speed: 0.4 + next() * 0.4, flap: 14 });
        root.add(still(f.root));
      }
    } else if (index === 1) {
      for (let i = 0; i < 26; i += 1) root.add(still(pine(-800 + i * 64 + next() * 30, -420 - next() * 360, 190 + next() * 210, ['#2f7a4c', '#256640', '#3a8a54'][i % 3])));
      for (const x of [-520, 500]) root.add(still(oak(x, -250, 260, ['#4a8a34', '#5c9c3e', '#3a742a'], next)));
      for (let i = 0; i < 4; i += 1) {
        const shaft = new THREE.Mesh(geometry('shaft', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ color: '#fff6b8', transparent: true, opacity: 0.1, depthWrite: false, fog: false }));
        shaft.scale.set(50 + next() * 40, 900, 1);
        shaft.rotation.z = -0.45;
        owned.push(shaft.material);
        root.add(at(shaft, -360 + i * 240, 60, -330));
      }
      const leaves = points(50, '#ffb43a', 11, next, () => [(next() - 0.5) * 1100, (next() - 0.5) * 520, -60 - next() * 200]);
      root.add(leaves.cloud);
      owned.push(leaves.geo, leaves.mat);
      ambient.push({ ...leaves, mode: 'fall' });
    } else if (index === 2) {
      const water = box('#6ab0b8', 3000, 4, 420, { metalness: 0.55, roughness: 0.18 });
      water.castShadow = false;
      root.add(at(water, 0, GROUND_Y - 1, -330));
      for (let i = 0; i < 7; i += 1) root.add(still(oak(-750 + i * 250, -640 - next() * 80, 120 + next() * 60, ['#7a8a34', '#94a040'], next)));
      const reed = geometry('reed', () => new THREE.CylinderGeometry(0.6, 1, 1, 6));
      const stems = [];
      root.add(scatter(reed, ['#6a7a2c', '#8a9a3c', '#566822'], 170, next, (n, i) => {
        const h = 34 + next() * 70;
        const x = (next() - 0.5) * 1100;
        const z = -60 - next() * 130;
        if (i % 4 === 0) stems.push([x, GROUND_Y + h, z]);
        return { position: [x, GROUND_Y + h / 2 - 4, z], scale: [2.2, h, 2.2], turn: (next() - 0.5) * 0.3 };
      }));
      root.add(scatter(geometry('tail', () => new THREE.CapsuleGeometry(1, 2.4, 4, 8)), ['#6e4422'], stems.length, next, (n, i) => ({ position: stems[i], scale: [4.5, 6, 4.5] })));
      root.add(scatter(geometry('pad', () => new THREE.CylinderGeometry(1, 1, 1, 14)), ['#4a8a3a'], 16, next, () => ({ position: spread(next, GROUND_Y + 2, -60, -260), scale: [18 + next() * 14, 3, 14] })));
      for (let i = 0; i < 3; i += 1) {
        const f = flier(['#8ae8ff', '#c8ff8a', '#ffb0f0'][i], true);
        fliers.push({ ...f, x: -300 + i * 300, y: -140 + next() * 90, z: -100, r: 90, speed: 0.7 + next() * 0.5, flap: 38 });
        root.add(still(f.root));
      }
    } else if (index === 3) {
      for (let i = 0; i < 6; i += 1) {
        const x = -560 + i * 225 + next() * 40;
        const w = 80 + next() * 40;
        const h = 64 + next() * 40;
        const house = group(at(box(['#3a3458', '#44385a', '#2e3a5a'][i % 3], w, h, 70), 0, h / 2, 0));
        const roof = cone('#221c34', w * 0.76, h * 0.7);
        roof.rotation.y = Math.PI / 4;
        roof.scale.z = 58;
        house.add(at(roof, 0, h * 1.34, 0), at(box('#2a2038', 14, 34, 14), w * 0.26, h * 1.4, 0));
        for (const dx of [-w * 0.24, w * 0.24]) house.add(at(box('#ffd36a', 17, 19, 2, { basic: true }), dx, h * 0.55, 36));
        root.add(still(at(house, x, GROUND_Y - 6, -400 - next() * 120)));
      }
      for (let i = 0; i < 8; i += 1) root.add(still(pine(-700 + i * 200 + next() * 60, -620, 140 + next() * 90, '#18343c')));
      const flies = points(36, '#e8ff8a', 16, next, () => [(next() - 0.5) * 1050, GROUND_Y + 20 + next() * 220, -40 - next() * 180], true);
      root.add(flies.cloud);
      owned.push(flies.geo, flies.mat);
      ambient.push({ ...flies, mode: 'wander' });
    } else if (index === 4) {
      for (let i = 0; i < 16; i += 1) root.add(still(pine(-760 + i * 100 + next() * 50, -320 - next() * 420, 110 + next() * 130, ['#3a6a68', '#2e5a5c'][i % 2], true)));
      const snowman = group(
        at(ball('#ffffff', 34), 0, 28, 0), at(ball('#ffffff', 24), 0, 76, 0), at(ball('#ffffff', 17), 0, 112, 0),
        at(box('#2a2a34', 30, 5, 30), 0, 127, 0), at(rod('#2a2a34', 12, 20), 0, 138, 0),
        at(ball('#1a1a1a', 2.6), -6, 116, 16), at(ball('#1a1a1a', 2.6), 6, 116, 16), at(rod('#d8403a', 25, 7), 0, 96, 0),
      );
      const carrot = cone('#ff8a2a', 4, 18);
      carrot.rotation.x = Math.PI / 2;
      snowman.add(at(carrot, 0, 110, 25));
      root.add(still(at(snowman, -420, GROUND_Y - 8, -170)));
      const snow = points(220, '#ffffff', 9, next, () => [(next() - 0.5) * 1200, (next() - 0.5) * 560, 60 - next() * 420]);
      root.add(snow.cloud);
      owned.push(snow.geo, snow.mat);
      ambient.push({ ...snow, mode: 'snow' });
    } else {
      const caps = ['#40e8c8', '#ff6ad0', '#8a7aff', '#ffc04a'];
      for (let i = 0; i < 16; i += 1) {
        const h = 40 + next() * 130;
        const color = caps[i % caps.length];
        const cap = new THREE.Mesh(geometry('cap', () => new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), material(color, { emissive: color, emissiveIntensity: 0.45 }));
        cap.scale.set(h * 0.42, h * 0.3, h * 0.42);
        cap.position.y = h;
        const shroom = group(at(rod('#d8c8f0', h * 0.08, h, {}, 0.7), 0, h / 2, 0), cap);
        root.add(still(at(shroom, -620 + i * 82 + next() * 40, GROUND_Y - 6, -210 - next() * 420)));
      }
      for (const x of [-480, 470]) {
        const crystal = new THREE.Mesh(geometry('shard', () => new THREE.OctahedronGeometry(1)), material('#a8d8ff', { emissive: '#4a6ae0', emissiveIntensity: 0.7, roughness: 0.2 }));
        crystal.scale.set(20, 70, 20);
        root.add(at(crystal, x, GROUND_Y + 40, -140));
      }
      const sparks = points(70, '#ffd8ff', 13, next, () => [(next() - 0.5) * 1100, (next() - 0.5) * 520, -50 - next() * 260], true);
      root.add(sparks.cloud);
      owned.push(sparks.geo, sparks.mat);
      ambient.push({ ...sparks, mode: 'rise' });
    }

    // Tufts along the front edge.
    root.add(scatter(geometry('tuft', () => new THREE.ConeGeometry(1, 1, 5)), index === 4 ? ['#ffffff', '#e8f2ff'] : [theme.hill[0], theme.hill[1]], 110, next, () => {
      const h = 9 + next() * 14;
      return { position: [(next() - 0.5) * 1100, GROUND_Y + h / 2 - 2, 20 + next() * 90], scale: [3 + next() * 3, h, 3], turn: (next() - 0.5) * 0.5 };
    }));

    return { root, owned, fliers, clouds, ambient };
  }

  function animate(time, dt) {
    if (!current) return;
    for (const { object, speed } of current.clouds) {
      object.position.x += speed * dt;
      if (object.position.x > 900) object.position.x = -900;
    }
    for (const f of current.fliers) {
      const a = time * f.speed;
      f.root.position.set(f.x + Math.cos(a) * f.r, f.y + Math.sin(a * 2.3) * 26, f.z);
      f.wings.forEach((wing, i) => { wing.rotation.y = Math.sin(time * f.flap) * 0.9 * (i ? 1 : -1); });
    }
    for (const { geo, mat, seeds, mode } of current.ambient) {
      if (mode === 'twinkle') {
        mat.opacity = 0.75 + Math.sin(time * 1.7) * 0.2;
        continue;
      }
      const positions = geo.attributes.position.array;
      seeds.forEach((seed, i) => {
        let { x, y } = seed;
        if (mode === 'fall' || mode === 'snow') {
          y = 270 - ((270 - seed.y + time * seed.speed * (mode === 'snow' ? 34 : 26)) % 540);
          x += Math.sin(time * seed.speed + seed.phase) * 24;
        } else if (mode === 'rise') {
          y = -270 + ((seed.y + 270 + time * seed.speed * 18) % 540);
          x += Math.sin(time * 0.6 + seed.phase) * 16;
        } else {
          x += Math.sin(time * seed.speed * 0.6 + seed.phase) * 36;
          y += Math.cos(time * seed.speed * 0.8 + seed.phase) * 22;
        }
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
      });
      geo.attributes.position.needsUpdate = true;
      if (mode === 'wander') mat.opacity = 0.7 + Math.sin(time * 3) * 0.3;
    }
  }

  function clear() {
    if (!current) return;
    scene.remove(current.root);
    current.owned.forEach(item => item.dispose());
    current.root.traverse(child => { if (child.isInstancedMesh) child.dispose(); });
    current = null;
    scene.background = null;
  }

  return {
    use(index) {
      if (current && current.index === index) return;
      clear();
      current = { ...build(index), index };
      scene.add(current.root);
    },
    animate,
    dispose: clear,
  };
}
