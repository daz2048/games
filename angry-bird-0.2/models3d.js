import { canvasTexture, merge, random, roundedBox } from './shapes3d.js?v=14';
import { createTreasure } from './treasure3d.js?v=14';

const DEPTH = 40;
const TEXTURE_SPAN = 128;

export function damageStage(hp, maxHp) {
  if (hp > maxHp * 0.7) return 0;
  return hp > maxHp * 0.35 ? 1 : 2;
}

export function createModels(THREE, { levels, skins, anisotropy }) {
  const { BIRDS, PIG, BOSSES, BOAR_TYPES, SLING } = levels;
  const cache = new Map();
  const cached = (key, build) => {
    if (!cache.has(key)) cache.set(key, build());
    return cache.get(key);
  };
  const ball = new THREE.SphereGeometry(1, 36, 24);
  const bead = new THREE.SphereGeometry(1, 18, 12);
  const cone = new THREE.ConeGeometry(1, 1, 24);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 28);

  const toy = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const sore = toy.clone();
  sore.color.set(0xcdb9b4);
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.75, emissive: 0x5a3500, emissiveIntensity: 0.5 });

  const jewel = new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.2, emissive: 0xffffff, emissiveIntensity: 0.07 });

  const gilded = new THREE.MeshPhysicalMaterial({ color: 0xffb822, metalness: 0.85, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 2, emissive: 0xa85c00, emissiveIntensity: 0.5 });

  const iced = gilded.clone();
  iced.color.set(0x8fdcff);
  iced.metalness = 0.1;
  iced.emissive.set(0x2a7fb8);
  const frozenSkin = toy.clone();
  frozenSkin.color.set(0x8fd8ff);
  frozenSkin.emissive.set(0x1f5f90);

  function mesh(geometry, material, shadows = true) {
    const result = new THREE.Mesh(geometry, material);
    result.castShadow = shadows;
    result.receiveShadow = shadows;
    return result;
  }

  // ---------- blocks ----------
  function woodTexture() {
    return canvasTexture(THREE, 512, 512, (g, w, h) => {
      const rand = random(11);
      g.fillStyle = '#d39a56';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2.5) {
        const wave = 2 + rand() * 5;
        const phase = rand() * 6;
        g.strokeStyle = rand() > 0.4 ? `rgba(110,62,22,${0.08 + rand() * 0.3})` : `rgba(255,220,160,${0.08 + rand() * 0.24})`;
        g.lineWidth = 0.8 + rand() * 2.4;
        g.beginPath();
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 + phase) * wave);
        g.stroke();
      }
      for (let i = 0; i < 9; i += 1) {
        const x = 30 + rand() * (w - 60);
        const y = 20 + rand() * (h - 40);
        for (let ring = 5; ring > 0; ring -= 1) {
          g.strokeStyle = `rgba(92,48,16,${0.75 - ring * 0.12})`;
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(x, y, ring * 5, ring * 2.6, 0, 0, Math.PI * 2);
          g.stroke();
        }
      }
    });
  }

  function stoneTexture() {
    return canvasTexture(THREE, 512, 512, (g, w, h) => {
      const rand = random(23);
      g.fillStyle = '#a3abb2';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i += 1) {
        const light = rand() > 0.5;
        g.fillStyle = light ? `rgba(226,232,238,${rand() * 0.16})` : `rgba(48,56,68,${rand() * 0.16})`;
        g.beginPath();
        g.ellipse(rand() * w, rand() * h, 3 + rand() * 24, 3 + rand() * 14, rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 130; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 2 + rand() * 5;
        g.fillStyle = 'rgba(48,54,64,.5)';
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(240,244,248,.35)';
        g.beginPath(); g.arc(x + 1.5, y + 2, r * 0.7, 0, Math.PI * 2); g.fill();
      }
    });
  }

  function crackTexture(stage, color) {
    return canvasTexture(THREE, 256, 256, (g, w, h) => {
      const rand = random(40 + stage);
      g.strokeStyle = color;
      g.lineCap = 'round';
      const branch = (x, y, angle, length, width) => {
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(x, y);
        for (let walked = 0; walked < length; walked += 14) {
          angle += (rand() - 0.5) * 1.1;
          x += Math.cos(angle) * 14;
          y += Math.sin(angle) * 14;
          g.lineTo(x, y);
          if (width > 2 && rand() > 0.7) {
            g.stroke();
            branch(x, y, angle + (rand() > 0.5 ? 0.9 : -0.9), length * 0.35, width * 0.55);
            g.lineWidth = width;
            g.beginPath();
            g.moveTo(x, y);
          }
        }
        g.stroke();
      };
      for (let i = 0; i < stage * 4; i += 1) branch(rand() * w, rand() * h, rand() * Math.PI * 2, 110 + stage * 40, 3 + stage);
    });
  }

  const surface = texture => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, anisotropy);
    return texture;
  };
  const wood = surface(woodTexture());
  const stone = surface(stoneTexture());
  const materials = {
    wood: [0xffffff, 0xffe6c4, 0xf0cfa6].map(color => new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 1.6, color, roughness: 0.72 })),
    stone: [0xffffff, 0xdfe6f0].map(color => new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 3, color, roughness: 0.92 })),
    glass: [new THREE.MeshPhysicalMaterial({
      color: 0x9feaff, transparent: true, opacity: 0.5, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.8,
      emissive: 0x1f8fb0, emissiveIntensity: 0.22,
    })],
  };
  const cracks = {};
  Object.entries({ wood: '#3a1c08', stone: '#20262e', glass: '#ffffff' }).forEach(([name, color]) => {
    cracks[name] = [1, 2].map(stage => new THREE.MeshBasicMaterial({
      map: surface(crackTexture(stage, color)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      opacity: name === 'glass' ? 0.95 : 0.85,
    }));
  });
  const glassEdge = new THREE.LineBasicMaterial({ color: 0xf2fdff, transparent: true, opacity: 0.75 });

  // Texture u always follows the long side, so wood grain runs along posts and beams.
  function mapGrain(geometry, width, height) {
    const { position, normal, uv } = geometry.attributes;
    const shift = ((width * 7 + height * 13) % 64) / 64;
    for (let i = 0; i < position.count; i += 1) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      const n = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
      const flat = n.indexOf(Math.max(...n));
      const long = width >= height ? 0 : 1;
      const u = flat === long ? 2 : long;
      const v = [0, 1, 2].find(axis => axis !== flat && axis !== u);
      uv.setXY(i, p[u] / TEXTURE_SPAN + shift, p[v] / TEXTURE_SPAN + shift);
    }
    return geometry;
  }

  function crateParts(size) {
    const edge = size * 0.17;
    const inner = size - edge * 2;
    const front = size / 2;
    const slab = (w, h, x, y, angle = 0) => {
      const part = mapGrain(roundedBox(THREE, w, h, 3, 1), w, h);
      part.rotateZ(angle);
      part.translate(x, y, front);
      return part;
    };
    return [
      slab(size, edge, 0, (size - edge) / 2), slab(size, edge, 0, (edge - size) / 2),
      slab(edge, inner, (edge - size) / 2, 0), slab(edge, inner, (size - edge) / 2, 0),
      slab(inner * 1.24, edge * 0.85, 0, 0, Math.PI / 4),
    ];
  }

  function joinTextured(parts) {
    const joined = new THREE.BufferGeometry();
    ['position', 'normal', 'uv'].forEach(name => {
      const arrays = parts.map(part => part.attributes[name].array);
      const all = new Float32Array(arrays.reduce((sum, array) => sum + array.length, 0));
      arrays.reduce((offset, array) => { all.set(array, offset); return offset + array.length; }, 0);
      joined.setAttribute(name, new THREE.BufferAttribute(all, name === 'uv' ? 2 : 3));
    });
    return joined;
  }

  let blockCount = 0;
  function block(material, width, height) {
    const cube = width === height;
    const depth = cube ? width : DEPTH;
    const key = `${width}-${height}`;
    const geometry = cached(`block-${material}-${key}`, () => {
      const base = mapGrain(roundedBox(THREE, width, height, depth, material === 'stone' ? 2.6 : 1.8), width, height);
      return cube && material === 'wood' ? joinTextured([base, ...crateParts(width)]) : base;
    });
    const variants = materials[material];
    const body = mesh(geometry, variants[blockCount % variants.length]);
    blockCount += 1;
    const root = new THREE.Group();
    root.add(body);
    if (material === 'glass') {
      root.add(new THREE.LineSegments(cached(`edges-${key}`, () => new THREE.EdgesGeometry(new THREE.BoxGeometry(width - 1, height - 1, depth - 1))), glassEdge));
    }
    const crack = new THREE.Mesh(cached(`crack-${key}`, () => {
      const plane = new THREE.PlaneGeometry(width - 2, height - 2);
      for (let i = 0; i < 4; i += 1) plane.attributes.uv.setXY(i, plane.attributes.position.getX(i) / 70 + 0.4, plane.attributes.position.getY(i) / 70 + 0.6);
      return plane;
    }), cracks[material][0]);
    crack.position.z = depth / 2 + (cube && material === 'wood' ? 1.8 : 0.3);
    crack.visible = false;
    crack.renderOrder = 2;
    root.add(crack);
    return {
      root,
      update(object) {
        root.rotation.z = -object.rotation;
        if (object.frozen) body.material = iced;
        else if (object.golden) body.material = gilded;
        const stage = damageStage(object.hp, object.maxHp);
        crack.visible = stage > 0;
        if (stage) crack.material = cracks[material][stage - 1];
      },
    };
  }

  // ---------- birds: unit radius, facing +x ----------
  const HATS = {
    none: () => [],
    cap: () => [
      { geo: new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), at: [-0.06, 0.48, 0], scale: [0.84, 0.66, 0.84], color: 0x2f6fd0 },
      { geo: cylinder, at: [0.72, 0.52, 0], rot: [0, 0, -0.12], scale: [0.55, 0.08, 0.58], color: 0x2459ab },
      { geo: bead, at: [-0.06, 1.14, 0], scale: [0.11, 0.08, 0.11], color: 0xffffff },
    ],
    headband: () => [
      { geo: new THREE.TorusGeometry(0.87, 0.12, 12, 44), at: [0, 0.52, 0], rot: [Math.PI / 2, 0, 0], color: 0xffffff },
      { geo: new THREE.TorusGeometry(0.89, 0.05, 10, 44), at: [0, 0.52, 0], rot: [Math.PI / 2, 0, 0], scale: [1.04, 1.04, 1], color: 0xe23b3b },
      { geo: bead, at: [-1.12, 0.38, 0.12], rot: [0, 0, 0.6], scale: [0.4, 0.1, 0.05], color: 0xffffff },
      { geo: bead, at: [-1.06, 0.2, -0.06], rot: [0, 0, 0.95], scale: [0.38, 0.1, 0.05], color: 0xffffff },
    ],
    party: () => [
      { geo: cone, at: [-0.05, 1.42, 0], scale: [0.5, 1.2, 0.5], color: 0xe63fb5 },
      { geo: new THREE.TorusGeometry(0.4, 0.06, 10, 30), at: [-0.05, 1.1, 0], rot: [Math.PI / 2, 0, 0], color: 0xffe45c },
      { geo: new THREE.TorusGeometry(0.24, 0.06, 10, 30), at: [-0.05, 1.48, 0], rot: [Math.PI / 2, 0, 0], color: 0x5fd6ff },
      { geo: bead, at: [-0.05, 2.05, 0], scale: [0.17, 0.17, 0.17], color: 0xffe45c },
    ],
    shades: () => [
      { geo: roundedBox(THREE, 0.2, 0.36, 0.5, 0.05), at: [0.98, 0.2, 0.33], color: 0x101018 },
      { geo: roundedBox(THREE, 0.2, 0.36, 0.5, 0.05), at: [0.98, 0.2, -0.33], color: 0x101018 },
      { geo: roundedBox(THREE, 0.12, 0.1, 0.3, 0.03), at: [1.02, 0.3, 0], color: 0x101018 },
      { geo: roundedBox(THREE, 1, 0.09, 0.06, 0.02), at: [0.45, 0.3, 0.88], rot: [0, 0.35, 0], color: 0x101018 },
      { geo: roundedBox(THREE, 1, 0.09, 0.06, 0.02), at: [0.45, 0.3, -0.88], rot: [0, -0.35, 0], color: 0x101018 },
    ],
    tophat: () => [
      { geo: cylinder, at: [-0.05, 0.86, 0], scale: [0.86, 0.1, 0.86], color: 0x1d1d28 },
      { geo: new THREE.CylinderGeometry(1.08, 0.96, 1, 28), at: [-0.05, 1.36, 0], scale: [0.54, 0.96, 0.54], color: 0x1d1d28 },
      { geo: cylinder, at: [-0.05, 1.02, 0], scale: [0.56, 0.2, 0.56], color: 0xc63a3a },
    ],
    halo: () => [{ geo: new THREE.TorusGeometry(0.58, 0.085, 14, 44), at: [-0.05, 1.42, 0], rot: [Math.PI / 2 - 0.15, 0, 0], color: 0xffe45c }],
    crown: () => crownParts(0.62, 0.82, 0.42),
  };

  const SHAPES = {
    ball: bead, cone, tube: cylinder, gem: new THREE.OctahedronGeometry(1, 0), box: roundedBox(THREE, 1, 1, 1, 0.08),
    ring: new THREE.TorusGeometry(1, 0.07, 10, 40).rotateX(Math.PI / 2), dome: new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
  };
  const costume = parts => parts.map(([shape, at, scale, color, rot]) => ({ geo: SHAPES[shape], at, scale, color, rot }));

  function crownParts(radius, y, height) {
    const parts = [
      { geo: cylinder, at: [0, y + height * 0.25, 0], scale: [radius, height * 0.5, radius], color: 0xffc933 },
      { geo: new THREE.TorusGeometry(radius, 0.05, 10, 36), at: [0, y + 0.03, 0], rot: [Math.PI / 2, 0, 0], color: 0xffe07a },
    ];
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + 0.26;
      const x = Math.cos(angle) * radius * 0.88;
      const z = Math.sin(angle) * radius * 0.88;
      parts.push({ geo: cone, at: [x, y + height * 0.85, z], scale: [0.17, height, 0.17], color: 0xffc933 });
      parts.push({ geo: bead, at: [x, y + height * 1.4, z], scale: [0.075, 0.075, 0.075], color: i % 2 ? 0xe0344a : 0x46b8ff });
    }
    return parts;
  }

  // Original cast based on birds of the Podlasie forest, keyed by the power each one has.
  const CAST = {
    red: { body: 0xe39a5c, belly: 0xf8dfc2, wing: 0x2d2a33, stripe: 0xfff4e2, shape: [1, 0.96, 0.95], eye: [0.17, 0x1a1210], wingSpan: 1 },
    blue: { body: 0x0f9ea6, belly: 0xf28b3a, wing: 0x0b6f8c, stripe: 0x7fe6e0, shape: [1, 0.95, 0.95], eye: [0.18, 0x14181f], wingSpan: 0.95 },
    yellow: { body: 0x323c78, belly: 0xfff0da, wing: 0x222a58, stripe: 0x5a68b0, shape: [1.12, 0.86, 0.88], eye: [0.16, 0x11131f], wingSpan: 1.5 },
    black: { body: 0x71506f, belly: 0xdcbd94, wing: 0x4f3650, stripe: 0xb58fa8, shape: [0.97, 1.04, 0.99], eye: [0.31, 0xffa526], wingSpan: 1.05 },
    treasure: { body: 0xffb822, belly: 0xffd978, wing: 0xf0a41e, stripe: 0xfff0b8, shape: [1.02, 0.97, 0.96], eye: [0.17, 0x1a1210], wingSpan: 1.1 },
  };

  const treasure = createTreasure(THREE, { mesh, cached });
  const lookOf = type => BIRDS[type].look || CAST[type];

  function birdBody(type, skin) {
    const look = lookOf(type);
    const { hat } = skin;
    const covered = !skin.open && !['none', 'shades', 'headband', 'halo'].includes(hat);
    const sides = build => [1, -1].flatMap(build);
    const parts = [
      { geo: ball, scale: look.shape, color: look.body },
      { geo: ball, at: [0.2, -0.28, 0], scale: [0.73 * look.shape[0], 0.7, 0.76], color: look.belly },
    ];
    if (BIRDS[type].parts) {
      parts.push(...costume(BIRDS[type].parts), ...(covered ? [] : costume(BIRDS[type].crest)));
    } else if (type === 'red') {
      [[1.12, 0.02, -1.62, 0.12, 0.5], [1.48, -0.05, -1.82, 0.085, 0.42], [1.76, -0.16, -2.05, 0.05, 0.3]].forEach(([x, y, turn, width, length]) => parts.push({
        geo: cone, at: [x, y, 0], rot: [0, 0, turn], scale: [width, length, width], color: 0x4b3f3a,
      }));
      if (!covered) {
        [-0.5, -0.1, 0.3, 0.7, 1.1].forEach(tilt => {
          const at = distance => [0.05 - Math.sin(tilt) * distance, 0.42 + Math.cos(tilt) * distance, 0];
          parts.push({ geo: bead, at: at(0.72), rot: [0, 0, tilt], scale: [0.13, 0.42, 0.08], color: 0xf0843a });
          parts.push({ geo: bead, at: at(1.12), rot: [0, 0, tilt], scale: [0.1, 0.13, 0.085], color: 0x241d22 });
        });
      }
    } else if (type === 'blue') {
      parts.push({ geo: cone, at: [1.4, 0, 0], rot: [0, 0, -Math.PI / 2 - 0.05], scale: [0.15, 1, 0.15], color: 0x2b303c });
      sides(side => [
        { geo: bead, at: [0.4, 0.06, side * 0.82], rot: [0, side * -0.4, 0], scale: [0.3, 0.17, 0.12], color: 0xfff6e6 },
      ]).forEach(part => parts.push(part));
      if (!covered) [[-0.1, 0.96], [-0.42, 0.84], [-0.7, 0.62]].forEach(([x, y]) => parts.push({ geo: bead, at: [x, y, 0], rot: [0, 0, 0.95], scale: [0.12, 0.3, 0.16], color: 0x0b6f8c }));
    } else if (type === 'yellow') {
      parts.push({ geo: ball, at: [0.5, -0.05, 0], scale: [0.6, 0.42, 0.6], color: 0xb8492d });
      parts.push({ geo: cone, at: [1.2, 0.02, 0], rot: [0, 0, -Math.PI / 2], scale: [0.14, 0.3, 0.2], color: 0x23232e });
    } else if (type === 'treasure') {
      parts.push(...treasure.bodyParts());
    } else {
      parts.push({ geo: cone, at: [1.05, -0.06, 0], rot: [0, 0, -Math.PI + 0.5], scale: [0.14, 0.4, 0.15], color: 0x3a2f35 });
      sides(side => [{ geo: bead, at: [0.72, 0.2, side * 0.37], rot: [0, side * -0.45, 0], scale: [0.2, 0.43, 0.41], color: 0xf0dcbc }]).forEach(part => parts.push(part));
      if (!covered) sides(side => [{ geo: cone, at: [0.1, 1.12, side * 0.52], rot: [side * 0.35, 0, 0.3], scale: [0.18, 0.62, 0.14], color: 0x4f3650 }]).forEach(part => parts.push(part));
      [[-0.45, -0.22], [-0.45, 0.22], [-0.68, 0]].forEach(([y, z]) => parts.push({ geo: bead, at: [0.9 + y * 0.2, y, z], scale: [0.06, 0.1, 0.07], color: 0x8d6470 }));
    }
    const tails = type === 'yellow' ? [[-1.55, 0.2, 0.95], [-1.55, -0.2, 0.95]] : [[-1.08, 0.12, 0.6], [-1.08, -0.12, 0.6]];
    tails.forEach(([x, z, length]) => parts.push({
      geo: roundedBox(THREE, length, 0.1, 0.2, 0.04), at: [x, 0.02, z], rot: [0, z * (type === 'yellow' ? 1.3 : 0.6), -0.16], color: look.wing,
    }));
    return merge(THREE, [...parts, ...(['crown', 'halo'].includes(hat) || (hat === 'shades' && type === 'treasure') ? [] : skin.parts ? costume(skin.parts) : HATS[hat]())]);
  }

  function egg() {
    const root = new THREE.Group();
    const shell = mesh(cached('egg', () => merge(THREE, [{ geo: ball, scale: [0.86, 1.08, 0.86], color: BIRDS.egg.color }])), toy);
    shell.scale.setScalar(BIRDS.egg.radius);
    root.add(shell);
    return { root, update(object) { root.rotation.z = -object.rotation; } };
  }

  function bird(type, skinId) {
    const skin = skins.find(item => item.id === skinId) || skins[0];
    const { hat } = skin;
    const { radius } = BIRDS[type];
    if (type === 'egg') return egg();
    const look = lookOf(type);
    const root = new THREE.Group();
    const spin = new THREE.Group();
    const pose = new THREE.Group();
    pose.rotation.y = -0.62;
    pose.scale.setScalar(radius);
    root.add(spin);
    spin.add(pose);
    const precious = type === 'treasure';
    const plumage = precious ? treasure.gold : toy;
    pose.add(mesh(cached(`bird-${type}-${hat}`, () => birdBody(type, skin)), plumage));
    if (hat === 'crown' || hat === 'halo') pose.add(mesh(cached(`gold-${hat}`, () => merge(THREE, HATS[hat]())), gold));
    const [eyeSize, iris] = look.eye;
    const owl = type === 'black';
    const eyes = mesh(cached(`bird-eyes-${type}`, () => merge(THREE, [1, -1].flatMap(side => [
      { geo: bead, at: [owl ? 0.86 : 0.8, 0, side * 0.38], scale: [eyeSize * 0.6, eyeSize, eyeSize], color: iris },
      ...(owl ? [{ geo: bead, at: [1.0, 0, side * 0.39], scale: [0.06, 0.16, 0.15], color: 0x15101a }] : []),
      { geo: bead, at: [owl ? 1.05 : 0.9, 0.07, side * 0.38 + 0.05], scale: [0.03, 0.05, 0.05], color: 0xffffff },
    ]))), toy);
    eyes.position.y = 0.17;
    eyes.visible = hat !== 'shades' && !precious;
    pose.add(eyes);
    const wingShape = cached(`wing-${type}`, () => merge(THREE, [
      { geo: bead, at: [-0.28 * look.wingSpan, 0, 0], scale: [0.52 * look.wingSpan, 0.32, 0.12], color: look.wing },
      ...[-0.1, -0.36, -0.62].map(x => ({ geo: bead, at: [x * look.wingSpan, -0.02, 0], scale: [0.055, 0.24 + x * 0.12, 0.135], color: look.stripe })),
    ]));
    const wings = [1, -1].map(side => {
      const wing = mesh(wingShape, plumage);
      wing.position.set(0.12, -0.05, side * 0.92);
      pose.add(wing);
      return wing;
    });
    const outfit = precious ? treasure.dress({ root, pose, radius, skin, wings }) : null;
    const offset = Math.random() * 5;
    let squash = 0;
    let tilt = 0;
    let face = 1;
    let yaw = pose.rotation.y;
    return {
      root,
      hit(strength) { squash = Math.min(0.34, Math.max(squash, strength * 0.024)); },
      update(object, context, queued) {
        const { time, step, calm, dragging } = context;
        const speed = object.body ? object.body.speed : 0;
        const airborne = object.kind === 'bird' && object.body && object.body.frictionAir === 0;
        const aimed = !object.kind && queued < 0;
        let target = 0;
        if (object.pilot) {
          const { x, y } = object.body.velocity;
          face = object.flipX ? -1 : 1;
          target = face * Math.atan2(-y, Math.max(8, Math.abs(x))) * 0.7;
        } else {
          face = 1;
        }
        // Turning round swings past the camera, so he never flies upside down.
        yaw += ((face > 0 ? -0.62 : 0.62 - Math.PI) - yaw) * (1 - Math.exp(-step * 10));
        pose.rotation.y = yaw;
        if (!object.pilot && airborne && speed > 0.5) target = Math.atan2(-object.body.velocity.y, object.body.velocity.x);
        else if (aimed && dragging) target = Math.atan2(object.y - SLING.y, Math.max(8, SLING.x - object.x));
        tilt += (target - tilt) * (1 - Math.exp(-step * 14));
        squash *= Math.exp(-step * 9);
        const stretch = airborne && !calm ? Math.min(0.2, speed * 0.009) : 0;
        spin.rotation.z = tilt - (object.rotation || 0);
        spin.scale.set(1 + stretch, 1 - stretch * 0.6, 1);
        const alpha = (object.alpha === undefined ? 1 : object.alpha) * (object.scaleX || 1) * (outfit ? outfit.update(context, speed, object.scaleX > 1) : 1);
        if (outfit && aimed) root.position.z += 38;
        const breathe = calm || airborne ? 0 : Math.sin(time * 3 + offset) * 0.015;
        root.scale.set((1 + squash) * alpha, (1 - squash + breathe) * alpha, alpha);
        if (queued >= 0 && !calm) root.position.y += Math.max(0, Math.sin(time * 2.1 + queued * 1.7 + offset) - 0.75) * 34;
        eyes.scale.y = (time + offset) % 3.4 < 0.12 && !calm ? 0.12 : 1;
        const flap = airborne && !calm ? Math.sin(time * 34) * 0.7 : 0.12;
        wings[0].rotation.x = -0.25 - flap;
        wings[1].rotation.x = 0.25 + flap;
      },
    };
  }

  // ---------- wild boars: unit radius, facing +z ----------
  function pigBody(fur = 0x8a5c3c, belly = 0xb98a62, muzzle = 0x9c6c4a) {
    const dark = 0x4a2f22;
    const nose = 0xd9a48a;
    const parts = [
      { geo: ball, scale: [1, 0.96, 0.96], color: fur },
      { geo: ball, at: [0, -0.34, 0.2], scale: [0.78, 0.66, 0.78], color: belly },
      { geo: new THREE.CylinderGeometry(0.3, 0.46, 0.56, 24), at: [0, -0.16, 1.08], rot: [Math.PI / 2, 0, 0], color: muzzle },
      { geo: cylinder, at: [0, -0.16, 1.38], rot: [Math.PI / 2, 0, 0], scale: [0.32, 0.1, 0.26], color: nose },
    ];
    [1, -1].forEach(side => {
      parts.push({ geo: bead, at: [side * 0.12, -0.15, 1.44], scale: [0.055, 0.08, 0.03], color: dark });
      parts.push({ geo: cone, at: [side * 0.42, -0.3, 1.12], rot: [0.35, 0, side * -0.55], scale: [0.09, 0.42, 0.09], color: 0xfff6e0 });
      parts.push({ geo: cone, at: [side * 0.66, 0.84, 0.02], rot: [0, 0, side * -0.6], scale: [0.2, 0.52, 0.12], color: dark });
      parts.push({ geo: bead, at: [side * 0.42, -0.92, 0.3], scale: [0.2, 0.13, 0.24], color: 0x33211a });
    });
    [-0.75, -0.45, -0.15, 0.15, 0.42].forEach((z, i) => parts.push({
      geo: cone, at: [0, 0.98 - Math.abs(z) * 0.36, z], rot: [z * 0.7 - 0.25, 0, i % 2 ? 0.16 : -0.16], scale: [0.17, 0.46, 0.17], color: dark,
    }));
    return merge(THREE, parts);
  }

  function acornCap() {
    return merge(THREE, [
      { geo: new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), at: [0, 0.6, 0], scale: [0.86, 0.66, 0.86], color: 0xa9742f },
      ...[0.62, 0.8, 0.97].map((y, i) => ({ geo: new THREE.TorusGeometry(0.86 - i * 0.08, 0.075, 10, 32), at: [0, y, 0], rot: [Math.PI / 2, 0, 0], color: i % 2 ? 0x8a5a22 : 0xc08a40 })),
      { geo: cylinder, at: [0.05, 1.38, 0], rot: [0, 0, -0.25], scale: [0.09, 0.36, 0.09], color: 0x6b4420 },
      { geo: bead, at: [0.36, 1.42, 0], rot: [0, 0, 0.5], scale: [0.3, 0.13, 0.05], color: 0x6fa83a },
    ]);
  }

  // Armour for the first three bosses; the others bring their own parts from bosses.js. It falls off at half health.
  const ARMOUR = {
    iron: () => [
      { geo: SHAPES.dome, at: [0, 0.3, -0.05], scale: [1.04, 0.86, 1.02], color: 0x8a94a6 }, { geo: SHAPES.ring, at: [0, 0.34, -0.05], scale: [1.04, 1.2, 1.02], color: 0xc9922e },
      { geo: cone, at: [0, 1.34, -0.05], scale: [0.15, 0.55, 0.15], color: 0xc9922e },
      ...[1, -1].flatMap(side => [
        { geo: cone, at: [side * 0.98, 0.98, 0], rot: [0, 0, side * -0.7], scale: [0.18, 0.8, 0.18], color: 0xf4e8d0 }, { geo: ball, at: [side * 0.98, -0.12, 0], scale: [0.2, 0.42, 0.44], color: 0x6f7a8e },
      ]),
      ...[-0.9, -0.45, 0, 0.45, 0.9].map(a => ({ geo: bead, at: [Math.sin(a) * 1.05, 0.44, Math.cos(a) * 1.05 - 0.05], scale: [0.07, 0.07, 0.07], color: 0xffe07a })),
    ],
    crystal: () => [-1.1, -0.65, -0.2, 0.25, 0.7, 1.15].flatMap((a, i) => [0, -0.55].map((z, row) => ({
      geo: SHAPES.gem, at: [Math.sin(a) * 1.06, 0.12 + Math.cos(a) * 1.0, z], rot: [0, 0.5, -a], scale: [0.2, 0.5 - Math.abs(a) * 0.14, 0.2], color: [0x6ae8ff, 0xc88aff, 0xff8ad8][(i + row) % 3],
    }))),
    king: () => [
      ...crownParts(0.72, 0.74, 0.56), { geo: roundedBox(THREE, 2, 1.9, 0.14, 0.06), at: [0, -0.1, -0.98], rot: [0.12, 0, 0], color: 0xc4202e },
      { geo: SHAPES.ring, at: [0, -0.48, 0], scale: [0.95, 2.4, 0.95], color: 0xfff4e4 }, { geo: SHAPES.gem, at: [0, -0.64, 1.0], scale: [0.16, 0.2, 0.1], color: 0x46b8ff },
    ],
  };
  const FINISH = { iron: 'toy', crystal: 'jewel', king: 'gold' };
  const HIDE = { iron: 0xb0b8cc, crystal: 0xb8a4f0, king: 0xf0b0a0 };

  const blend = (from, to, share) => new THREE.Color(from).lerp(new THREE.Color(to), share).getHex();
  const bubbleSkin = new THREE.MeshPhysicalMaterial({ color: 0xb4f0ff, transparent: true, opacity: 0.3, roughness: 0.02, clearcoat: 1, iridescence: 1, envMapIntensity: 2.2, depthWrite: false });

  function pig({ big, boss, type, mighty }) {
    const kind = BOAR_TYPES[type];
    const radius = boss ? BOSSES[boss].radius : big ? PIG.bigRadius : PIG.radius;
    const root = new THREE.Group();
    const spin = new THREE.Group();
    const pose = new THREE.Group();
    pose.scale.setScalar(radius);
    pose.rotation.y = -0.3;
    root.add(spin);
    spin.add(pose);
    const healthy = (kind || BOSSES[boss] || {}).solid ? gold : toy;
    const hide = boss && (HIDE[boss] || BOSSES[boss].hide);
    const coat = boss ? BOSSES[boss].coat || [hide, blend(hide, 0xffffff, 0.5)] : kind && kind.coat;
    const body = mesh(cached(`pig-${boss || type || 'plain'}`, () => (coat ? pigBody(coat[0], coat[1], blend(coat[0], coat[1], 0.4)) : pigBody())), healthy);
    pose.add(body);
    let balloons = null;
    let bubble = null;
    if (kind) {
      pose.add(mesh(cached(`outfit-${type}`, () => merge(THREE, costume(kind.parts))), healthy));
      if (kind.balloons) {
        balloons = mesh(cached(`balloons-${type}`, () => merge(THREE, costume(kind.balloons))), toy);
        pose.add(balloons);
      }
      if (kind.shield) {
        bubble = mesh(ball, bubbleSkin, false);
        bubble.scale.setScalar(1.5);
        bubble.renderOrder = 3;
        pose.add(bubble);
      }
    }
    let armour = null;
    let bar = null;
    if (boss) {
      armour = mesh(cached(`armour-${boss}`, () => merge(THREE, ARMOUR[boss] ? ARMOUR[boss]() : costume(BOSSES[boss].parts))), { gold, jewel, matte, toy }[FINISH[boss] || BOSSES[boss].finish]);
      pose.add(armour);
    }
    if (boss || mighty) {
      bar = healthBar(radius, mighty);
      root.add(bar.root);
    }
    if (big) {
      const cap = mesh(cached('boar-cap', acornCap), matte);
      cap.rotation.z = 0.1;
      pose.add(cap);
    }
    const eyes = new THREE.Group();
    eyes.position.y = 0.27;
    eyes.add(mesh(cached('pig-eyes', () => merge(THREE, [1, -1].map(side => ({
      geo: bead, at: [side * 0.38, 0, 0.8], scale: [0.2, 0.21, 0.17], color: 0xfff3d6,
    })))), toy));
    const pupils = mesh(cached('pig-pupils', () => merge(THREE, [1, -1].flatMap(side => [
      { geo: bead, at: [side * 0.37, 0, 0.97], scale: [0.1, 0.11, 0.05], color: 0x0b0b10 },
      { geo: bead, at: [side * 0.37 + 0.03, 0.04, 1.015], scale: [0.03, 0.03, 0.015], color: 0xffffff },
    ]))), toy, false);
    eyes.add(pupils);
    pose.add(eyes);
    const worry = mesh(cached('pig-worry', () => merge(THREE, [
      ...[1, -1].map(side => ({ geo: roundedBox(THREE, 0.36, 0.08, 0.1, 0.03), at: [side * 0.4, 0.56, 0.82], rot: [-0.3, 0, side * -0.42], color: 0x33211a })),
      { geo: roundedBox(THREE, 0.4, 0.13, 0.04, 0.015), at: [-0.56, 0.0, 0.8], rot: [0, -0.6, 0.6], color: 0xf5d9b0 },
      { geo: roundedBox(THREE, 0.4, 0.13, 0.04, 0.015), at: [-0.56, 0.0, 0.81], rot: [0, -0.6, -0.6], color: 0xf5d9b0 },
    ])), toy);
    worry.visible = false;
    pose.add(worry);
    const offset = Math.random() * 5;
    let squash = 0;
    return {
      root,
      hit(strength) { squash = Math.min(0.3, Math.max(squash, strength * 0.024)); },
      update(object, { time, step, calm, danger, targetX, targetY }) {
        spin.rotation.z = -object.rotation;
        squash *= Math.exp(-step * 8);
        const breathe = calm ? 0 : Math.sin(time * 2.6 + offset) * 0.018;
        root.scale.set(1 + squash - breathe, 1 - squash + breathe, 1);
        const dx = targetX - root.position.x;
        const dy = targetY - root.position.y;
        const length = Math.hypot(dx, dy) || 1;
        const turn = object.rotation;
        const lookX = (dx * Math.cos(turn) - dy * Math.sin(turn)) / length;
        const lookY = (dx * Math.sin(turn) + dy * Math.cos(turn)) / length;
        pupils.position.x += (lookX * 0.09 - pupils.position.x) * Math.min(1, step * 8);
        pupils.position.y += (lookY * 0.09 - pupils.position.y) * Math.min(1, step * 8);
        const hurt = damageStage(object.hp, object.maxHp) > 0;
        body.material = object.frozen && !object.tough ? frozenSkin : hurt && !boss ? sore : healthy;
        if (boss) {
          armour.visible = Boolean(BOSSES[boss].keeps) || object.hp > object.maxHp / 2;
        }
        if (bar) bar.set(object.hp / object.maxHp, object.maxHp);
        worry.visible = hurt;
        if (balloons) {
          balloons.visible = !hurt;
          balloons.rotation.z = object.rotation + (calm ? 0 : Math.sin(time * 1.4 + offset) * 0.07);
        }
        if (bubble) {
          bubble.visible = object.shield;
          bubble.scale.setScalar(1.5 + (calm ? 0 : Math.sin(time * 3 + offset) * 0.03));
        }
        const open = danger && !hurt ? 1.18 : hurt ? 0.8 : 1;
        eyes.scale.y = (time + offset) % 2.9 < 0.12 && !calm ? 0.12 : open;
      },
    };
  }

  // Remaining health as a number, in 50 steps so the pictures can be shared by all boars.
  function healthLabel(step, maxHp) {
    return cached(`hp-${maxHp}-${step}`, () => new THREE.MeshBasicMaterial({
      transparent: true, toneMapped: false, fog: false, depthTest: false,
      map: canvasTexture(THREE, 320, 64, (g, w, h) => {
        g.font = '900 46px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 12;
        g.strokeStyle = '#2a0f10';
        const text = Math.floor((maxHp * step) / 50).toLocaleString('en-GB');
        g.strokeText(text, w / 2, h / 2);
        g.fillStyle = step > 25 ? '#ffe9a0' : step > 10 ? '#ffb04a' : '#ff6a5a';
        g.fillText(text, w / 2, h / 2);
      }),
    }));
  }

  function healthBar(radius, numbered) {
    const root = new THREE.Group();
    root.position.set(0, radius * 1.95, 30);
    root.scale.setScalar(radius < 30 ? 0.74 : Math.max(1, radius / 50));
    const flat = color => new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, depthTest: false });
    const plane = cached('bar', () => new THREE.PlaneGeometry(1, 1));
    const layer = (material, width, height, order) => {
      const part = new THREE.Mesh(plane, material);
      part.scale.set(width, height, 1);
      part.renderOrder = order;
      root.add(part);
      return part;
    };
    layer(cached('bar-back', () => flat(0x1b1c26)), 84, 11, 7);
    const fill = layer(cached('bar-fill', () => flat(0xff4d3d)), 80, 7, 8);
    let label = null;
    return {
      root,
      set(share, maxHp) {
        if (numbered) {
          const material = healthLabel(Math.max(1, Math.ceil(share * 50)), maxHp);
          if (!label) {
            label = layer(material, 84, 17, 9);
            label.position.y = 14;
          }
          label.material = material;
        }
        const width = Math.max(0.01, 80 * share);
        fill.scale.x = width;
        fill.position.x = (width - 80) / 2;
      },
    };
  }

  // ---------- slingshot ----------
  function slingshot(x, y, ground) {
    const root = new THREE.Group();
    const bark = 0x8a5428;
    const pale = 0xe2b878;
    const prong = side => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, y - 56, 0), new THREE.Vector3(side * -6, y - 40, side * 11), new THREE.Vector3(side * -15, y - 20, side * 19), new THREE.Vector3(side * -18, y + 8, side * 22),
    ]), 20, 6.2, 14);
    root.add(mesh(merge(THREE, [
      { geo: new THREE.CylinderGeometry(7.5, 11, y - 46 - ground, 18), at: [0, (y - 46 + ground) / 2, 0], color: bark },
      ...[1, -1].flatMap(side => [
        { geo: prong(side), color: bark },
        { geo: bead, at: [side * -18, y + 8, side * 22], scale: [6.2, 3, 6.2], color: pale },
        { geo: new THREE.TorusGeometry(6.6, 1.6, 8, 20), at: [side * -17.6, y + 2, side * 21.8], rot: [Math.PI / 2, 0, 0], color: 0x3b1d10 },
      ]),
      ...[0, 4, 8].map(step => ({ geo: new THREE.TorusGeometry(8.4, 2, 8, 22), at: [0, y - 58 - step, 0], rot: [Math.PI / 2, 0, 0.1], color: pale })),
      ...[[-15, 9, 8], [13, 8, 12], [2, 10, 16], [17, 6, -8], [-12, 7, -13]].map(([dx, size, dz]) => ({
        geo: new THREE.IcosahedronGeometry(1, 1), at: [dx, ground + size * 0.3, dz], rot: [dx, size, dz], scale: [size, size * 0.72, size], color: 0x8b929a,
      })),
    ]), matte));
    root.position.x = x;

    const rubber = new THREE.MeshStandardMaterial({ color: 0x4a1f12, roughness: 0.6 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x9a5a2a, roughness: 0.8 });
    const bands = [1, -1].map(side => {
      const band = mesh(cylinder, rubber);
      root.add(band);
      return { band, anchor: new THREE.Vector3(side * -17.6, y + 2, side * 22) };
    });
    const pouch = mesh(roundedBox(THREE, 5, 17, 24, 2), leather);
    root.add(pouch);
    const rest = new THREE.Vector3(-4, y, 0);
    const point = rest.clone();
    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    return {
      root,
      reset() { point.copy(rest); velocity.set(0, 0, 0); },
      update(aimed, { step, calm }) {
        let angle = 0;
        if (aimed) {
          const dx = SLING.x - aimed.x;
          const dy = aimed.y - SLING.y;
          const length = Math.hypot(dx, dy);
          const reach = BIRDS[aimed.birdType].radius * 0.95;
          angle = length > 4 ? Math.atan2(dy, dx) : 0;
          velocity.set(0, 0, 0);
          point.set(-dx - Math.cos(angle) * reach, y - dy - Math.sin(angle) * reach, 0);
        } else if (calm) {
          point.copy(rest);
        } else {
          direction.subVectors(rest, point);
          velocity.addScaledVector(direction, 900 * step).multiplyScalar(Math.exp(-7 * step));
          point.addScaledVector(velocity, step);
        }
        pouch.position.copy(point);
        pouch.rotation.z = angle;
        bands.forEach(({ band, anchor }) => {
          direction.subVectors(point, anchor);
          const length = direction.length() || 1;
          band.position.addVectors(point, anchor).multiplyScalar(0.5);
          band.quaternion.setFromUnitVectors(up, direction.divideScalar(length));
          const thickness = Math.max(1.5, 3.4 - length * 0.014);
          band.scale.set(thickness, length, thickness);
        });
      },
    };
  }

  function aimDots() {
    const root = new THREE.Group();
    const limit = 12;
    const layer = (color, side) => {
      const dots = new THREE.InstancedMesh(bead, new THREE.MeshBasicMaterial({ color, side, toneMapped: false, fog: false }), limit);
      dots.frustumCulled = false;
      root.add(dots);
      return dots;
    };
    const rim = layer(0x20304a, THREE.BackSide);
    const core = layer(0xffffff, THREE.FrontSide);
    const matrix = new THREE.Matrix4();
    return {
      root,
      update(points) {
        const count = Math.min(limit, points.length);
        root.visible = count > 0;
        rim.count = count;
        core.count = count;
        for (let i = 0; i < count; i += 1) {
          const radius = 5 - i * 0.27;
          const x = points[i].x - levels.WORLD.width / 2;
          const y = levels.WORLD.height / 2 - points[i].y;
          core.setMatrixAt(i, matrix.makeScale(radius, radius, radius).setPosition(x, y, 0));
          rim.setMatrixAt(i, matrix.makeScale(radius * 1.35, radius * 1.35, radius * 1.35).setPosition(x, y, 0));
        }
        core.instanceMatrix.needsUpdate = true;
        rim.instanceMatrix.needsUpdate = true;
      },
    };
  }

  const goldSample = () => {
    const sample = block('stone', 40, 40);
    sample.root.children[0].material = gilded;
    return sample.root;
  };

  return { block, bird, pig, slingshot, aimDots, goldSample };
}
