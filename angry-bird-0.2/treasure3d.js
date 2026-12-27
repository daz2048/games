import { canvasTexture, merge, random, roundedBox } from './shapes3d.js?v=12';

const RUBY = 0xff1f4b;
const EMERALD = 0x12c46b;
const SAPPHIRE = 0x2f62ff;
const AMETHYST = 0xa844ff;
const DIAMOND = 0xe6fbff;
const GOLD = 0xffc02e;
const PALE_GOLD = 0xffe08a;
const DEEP_GOLD = 0xe0921a;
const PLATINUM = 0xf2f5ff;
const list = (count, build) => Array.from({ length: count }, (_, i) => build(i));

// The golden capercaillie loaded with M: crown, sunglasses, chain, cape and a jewelled tail.
// Everything is built around a bird of radius 1 that faces +x.
export function createTreasure(THREE, { mesh, cached }) {
  const gold = new THREE.MeshPhysicalMaterial({
    vertexColors: true, metalness: 0.82, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2.1, emissive: 0xa85c00, emissiveIntensity: 0.55,
  });
  const gems = new THREE.MeshPhysicalMaterial({
    vertexColors: true, flatShading: true, roughness: 0.04, metalness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0, iridescence: 0.2, iridescenceIOR: 1.6,
    envMapIntensity: 1.9,
  });
  const enamel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 });
  const velvet = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.85, sheen: 1, sheenColor: 0xff9ae0, sheenRoughness: 0.35, side: THREE.DoubleSide });
  const lens = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.03, metalness: 0.7, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.2 });

  const ball = new THREE.SphereGeometry(1, 20, 14);
  const tube = new THREE.CylinderGeometry(1, 1, 1, 24);
  const cone = new THREE.ConeGeometry(1, 1, 16);
  const link = new THREE.TorusGeometry(0.085, 0.032, 8, 14);
  // Brilliant cut: a flat table on a wide girdle, tapering to a point underneath.
  const brilliant = (() => {
    const top = new THREE.CylinderGeometry(0.56, 1, 0.36, 8).translate(0, 0.18, 0);
    const bottom = new THREE.ConeGeometry(1, 0.95, 8).rotateX(Math.PI).translate(0, -0.475, 0);
    return merge(THREE, [{ geo: top }, { geo: bottom }]);
  })();

  const up = new THREE.Vector3(0, 1, 0);
  const aim = direction => {
    const euler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...direction).normalize()));
    return [euler.x, euler.y, euler.z];
  };
  // A point on the body: `turn` runs from the beak (0) towards the near side, `y` is the height.
  const onBody = (turn, y, reach = 1) => {
    const side = Math.sqrt(Math.max(0, 1 - y * y)) * reach;
    return [Math.cos(turn) * side, y * reach, Math.sin(turn) * side];
  };
  const gem = (at, size, color, facing = at, stretch = 1) => ({ geo: brilliant, at, rot: aim(facing), scale: [size, size * stretch, size], color });

  // ---------- body ----------
  function bodyParts() {
    const parts = [
      { geo: cone, at: [1.24, -0.12, 0], rot: [0, 0, -Math.PI / 2 - 0.22], scale: [0.26, 0.62, 0.28], color: PLATINUM },
      { geo: cone, at: [1.08, -0.3, 0], rot: [0, 0, -Math.PI / 2 - 0.45], scale: [0.14, 0.38, 0.2], color: PALE_GOLD },
    ];
    // Overlapping engraved feathers on the back and sides.
    list(5, row => row).forEach(row => {
      const y = 0.62 - row * 0.27;
      const count = 11 - Math.abs(row - 2);
      list(count, i => {
        const turn = 0.95 + ((i + (row % 2) * 0.5) / count) * (Math.PI * 2 - 1.9);
        parts.push({ geo: ball, at: onBody(turn, y, 0.985), rot: [0, -turn, y * 0.9], scale: [0.07, 0.2, 0.17], color: (i + row) % 2 ? GOLD : DEEP_GOLD });
      });
    });
    return parts;
  }

  // ---------- crown, chain, sunglasses ----------
  function crownGold() {
    return [
      { geo: new THREE.CylinderGeometry(0.66, 0.6, 0.26, 40, 1, true), at: [0, 0.94, 0], color: GOLD }, { geo: new THREE.CylinderGeometry(0.62, 0.57, 0.26, 40, 1, true), at: [0, 0.94, 0], color: DEEP_GOLD },
      ...[0.82, 1.07].map((y, i) => ({ geo: new THREE.TorusGeometry(0.61 + i * 0.055, 0.045, 10, 44), at: [0, y, 0], rot: [Math.PI / 2, 0, 0], color: PALE_GOLD })),
      ...list(8, i => i).flatMap(i => {
        const turn = (i / 8) * Math.PI * 2 + 0.3;
        const [x, z] = [Math.cos(turn) * 0.68, Math.sin(turn) * 0.68];
        const height = i % 2 ? 0.34 : 0.52;
        return [
          { geo: cone, at: [x, 1.07 + height / 2, z], rot: [Math.sin(turn) * 0.16, 0, -Math.cos(turn) * 0.16], scale: [0.17, height, 0.1], color: GOLD },
          { geo: ball, at: [x * 1.09, 1.11 + height, z * 1.09], scale: [0.07, 0.07, 0.07], color: PALE_GOLD },
        ];
      }),
      ...[0, Math.PI / 2].map(turn => ({ geo: new THREE.TorusGeometry(0.6, 0.045, 8, 30, Math.PI), at: [0, 1.06, 0], rot: [0, turn + 0.3, 0], color: PALE_GOLD })),
      { geo: ball, at: [0, 1.7, 0], scale: [0.11, 0.11, 0.11], color: GOLD },
    ];
  }

  function crownGems() {
    return [
      ...list(8, i => {
        const turn = (i / 8) * Math.PI * 2 + 0.3;
        return gem([Math.cos(turn) * 0.66, 0.94, Math.sin(turn) * 0.66], 0.1, [RUBY, DIAMOND, SAPPHIRE, DIAMOND, EMERALD, DIAMOND, AMETHYST, DIAMOND][i], [Math.cos(turn), 0, Math.sin(turn)]);
      }),
      ...list(4, i => {
        const turn = (i / 4) * Math.PI * 2 + 0.3;
        return gem([Math.cos(turn) * 0.77, 1.32, Math.sin(turn) * 0.77], 0.085, DIAMOND, [Math.cos(turn), 0.1, Math.sin(turn)]);
      }),
      gem([0, 1.9, 0], 0.17, DIAMOND, [0.2, 1, 0.3], 1.15),
    ];
  }

  const PENDANT = onBody(0.5, -0.56, 1.14);

  function chainGold() {
    return [
      ...list(34, i => {
        const turn = (i / 34) * Math.PI * 2 + 0.5;
        const y = -0.3 - 0.16 * Math.cos(turn - 0.5);
        return { geo: link, at: onBody(turn, y, 1.07), rot: [i % 2 ? 0 : Math.PI / 2, -turn + Math.PI / 2, 0], scale: [1.15, 1, 1], color: i % 2 ? GOLD : PALE_GOLD };
      }),
      { geo: new THREE.TorusGeometry(0.27, 0.05, 10, 26), at: PENDANT, rot: [0, Math.PI / 2 - 0.5, 0], color: GOLD },
      ...list(10, i => {
        const around = (i / 10) * Math.PI * 2;
        const [x, y, z] = PENDANT;
        return { geo: ball, at: [x - Math.sin(0.5) * Math.cos(around) * 0.3, y + Math.sin(around) * 0.3, z + Math.cos(0.5) * Math.cos(around) * 0.3], scale: [0.045, 0.045, 0.045], color: PALE_GOLD };
      }),
    ];
  }

  function chestGems() {
    const outward = [Math.cos(0.5), -0.1, Math.sin(0.5)];
    return [
      gem([PENDANT[0] + 0.05, PENDANT[1], PENDANT[2] + 0.03], 0.25, DIAMOND, outward),
      // Pavé diamonds down the chest.
      ...list(3, row => row).flatMap(row => list(7 - row, i => gem(onBody((i - (6 - row) / 2) * 0.24 + 0.1, -0.66 - row * 0.12, 1.035), 0.06, i % 3 === 1 ? 0xbfefff : DIAMOND))),
    ];
  }

  function glassesGold() {
    return [
      ...[1, -1].flatMap(side => [
        { geo: roundedBox(THREE, 0.1, 0.5, 0.62, 0.045), at: [0.92, 0.22, side * 0.37], rot: [0, side * -0.32, 0], color: GOLD },
        { geo: roundedBox(THREE, 1, 0.09, 0.07, 0.03), at: [0.42, 0.34, side * 0.87], rot: [0, side * 0.38, 0], color: GOLD },
      ]),
      { geo: roundedBox(THREE, 0.1, 0.09, 0.26, 0.035), at: [1.01, 0.32, 0], color: PALE_GOLD },
    ];
  }

  const lenses = () => [1, -1].flatMap(side => [
    { geo: roundedBox(THREE, 0.1, 0.39, 0.5, 0.045), at: [0.965, 0.22, side * 0.385], rot: [0, side * -0.32, 0], color: 0x1a0f33 },
    { geo: roundedBox(THREE, 0.02, 0.3, 0.07, 0.008), at: [1.02, 0.24, side * 0.36 + 0.05], rot: [0.5, side * -0.32, 0], color: 0xc9b8ff },
  ]);

  // ---------- cape ----------
  function cape() {
    const cloth = new THREE.PlaneGeometry(1, 1, 26, 12);
    const { position } = cloth.attributes;
    const place = (u, v) => {
      const turn = Math.PI + u * 1.12;
      const fold = Math.sin(u * 17) * 0.055 * v;
      const reach = 1.03 + v * v * 0.62 + fold;
      return [Math.cos(turn) * reach - v * v * 0.42, 0.42 - v * 1.32 + v * v * 0.12, Math.sin(turn) * reach * 0.96];
    };
    for (let i = 0; i < position.count; i += 1) position.setXYZ(i, ...place(position.getX(i) * 2, 0.5 - position.getY(i)));
    cloth.computeVertexNormals();
    const rand = random(9);
    const trim = list(34, i => {
      const u = (i / 33) * 2 - 1;
      return { geo: ball, at: place(u, 1), scale: [0.12, 0.11, 0.12], color: 0xffffff };
    });
    const spots = list(17, i => {
      const [x, y, z] = place((i / 16) * 2 - 1, 1);
      return { geo: ball, at: [x * 1.055, y + (rand() - 0.5) * 0.08, z * 1.07], scale: [0.035, 0.06, 0.035], color: 0x17131c };
    });
    return [
      { geo: cloth, color: 0x7a16c4 }, ...trim, ...spots,
      ...list(15, i => ({ geo: ball, at: place((i / 14) * 2 - 1, 0.02), scale: [0.11, 0.1, 0.11], color: 0xffffff })),
    ];
  }

  // ---------- tail ----------
  const LONG = list(11, i => -1.4 + i * 0.28);
  const SHORT = list(8, i => -1.12 + i * 0.32);
  const fanAt = (angle, reach, front = 0) => [front - reach * 0.2, reach * Math.cos(angle), reach * Math.sin(angle)];
  const feather = (angle, length, width, color, front) => ({ geo: ball, at: fanAt(angle, length / 2 + 0.35, front), rot: [angle, 0, 0.2], scale: [0.045, length / 2, width], color });
  const FRONT = [1, 0.12, 0];

  const fanGold = () => [
    ...LONG.map((angle, i) => feather(angle, 1.5, 0.2, i % 2 ? GOLD : PALE_GOLD, 0)),
    ...LONG.map(angle => ({ geo: new THREE.TorusGeometry(0.15, 0.035, 8, 20), at: fanAt(angle, 1.68, 0.08), rot: [0, Math.PI / 2, 0], color: PALE_GOLD })),
    ...SHORT.map(angle => feather(angle, 0.98, 0.165, DEEP_GOLD, 0.1)),
  ];
  const fanEnamel = () => [
    ...LONG.map((angle, i) => feather(angle, 1.12, 0.1, i % 2 ? 0x7a1fd0 : 0x1236c8, 0.05)),
    ...SHORT.map(angle => feather(angle, 0.84, 0.115, 0x049a66, 0.13)),
  ];
  const fanGems = () => [
    ...LONG.map((angle, i) => gem(fanAt(angle, 1.68, 0.1), 0.15, [RUBY, DIAMOND, SAPPHIRE, DIAMOND, EMERALD, DIAMOND][i % 6], FRONT)),
    ...LONG.map(angle => gem(fanAt(angle, 1.94, 0.04), 0.08, DIAMOND, FRONT)),
    ...SHORT.map((angle, i) => gem(fanAt(angle, 1.16, 0.2), 0.1, i % 2 ? RUBY : DIAMOND, FRONT)),
  ];

  const wingGems = () => list(6, i => gem([0.08 - i * 0.14, 0.16 - Math.abs(i - 2.5) * 0.035, 0.115], 0.062, i % 2 ? DIAMOND : RUBY, [0, 0.15, 1]))
    .concat(list(4, i => gem([-0.08 - i * 0.16, -0.1, 0.12], 0.05, i % 2 ? SAPPHIRE : DIAMOND, [0, -0.1, 1])));

  // ---------- light ----------
  const rays = canvasTexture(THREE, 256, 256, (g, w) => {
    const half = w / 2;
    g.translate(half, half);
    list(14, i => {
      const angle = (i / 14) * Math.PI * 2;
      const width = i % 2 ? 0.07 : 0.13;
      const reach = half * (i % 2 ? 0.78 : 1);
      const fill = g.createRadialGradient(0, 0, 0, 0, 0, reach);
      fill.addColorStop(0, 'rgba(255,255,255,.75)');
      fill.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(angle - width) * reach, Math.sin(angle - width) * reach);
      g.lineTo(Math.cos(angle + width) * reach, Math.sin(angle + width) * reach);
      g.fill();
    });
    const core = g.createRadialGradient(0, 0, 0, 0, 0, half * 0.72);
    core.addColorStop(0, 'rgba(255,255,255,.85)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.fillRect(-half, -half, w, w);
  });
  const star = canvasTexture(THREE, 128, 128, (g, w) => {
    const half = w / 2;
    g.translate(half, half);
    g.fillStyle = '#fff';
    [[1, 0.055], [0.5, 0.05]].forEach(([length, width], layer) => list(4, i => {
      const angle = (i * Math.PI) / 2 + layer * (Math.PI / 4);
      g.beginPath();
      g.moveTo(Math.cos(angle) * half * length, Math.sin(angle) * half * length);
      g.lineTo(Math.cos(angle + 1.57) * half * width, Math.sin(angle + 1.57) * half * width);
      g.lineTo(Math.cos(angle - 1.57) * half * width, Math.sin(angle - 1.57) * half * width);
      g.fill();
    }));
    const core = g.createRadialGradient(0, 0, 0, 0, 0, half * 0.4);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.fillRect(-half, -half, w, w);
  });
  const glowMaterial = (map, color, opacity, depthTest, blending = THREE.AdditiveBlending) => new THREE.SpriteMaterial({ map, color, opacity, depthTest, transparent: true, depthWrite: false, blending, fog: false, toneMapped: false });
  const twinkle = glowMaterial(star, 0xfffbe8, 1, false);
  const halo = glowMaterial(rays, 0xffd24a, 0.8, true, THREE.NormalBlending);

  // ---------- divine parts ----------
  const holy = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, opacity: 0.9 });
  // Three pairs of wings made of light. `side` is +1 for the near wing and -1 for the far one.
  const lightWing = side => [[0.05, 1, 3, 8], [0.95, 1.65, 2.6, 7], [1.7, 2.4, 2, 6]].flatMap(([from, to, reach, count], tier) => list(count, i => {
    const k = i / (count - 1);
    const lean = from + (to - from) * k;
    const length = reach * (1 - 0.28 * Math.abs(k - 0.35));
    const direction = [-Math.sin(lean), Math.cos(lean), side * (0.62 - tier * 0.08)];
    const size = Math.hypot(...direction);
    return {
      geo: ball, at: direction.map(value => (value / size) * (length / 2 + 0.25)), rot: aim(direction), scale: [0.05, length / 2, 0.13 + 0.03 * (1 - k)],
      color: [[0xffffff, 0xfff3c4, 0xffd76a], [0xff9ae8, 0xd48aff, 0xffc4f4], [0x7ae8ff, 0x7a9cff, 0xc4f4ff]][tier][i % 3],
    };
  }));
  const haloRing = () => [
    { geo: new THREE.TorusGeometry(0.82, 0.075, 12, 48), rot: [Math.PI / 2, 0, 0], color: 0xfff6cf },
    { geo: new THREE.TorusGeometry(1.02, 0.028, 8, 48), rot: [Math.PI / 2, 0, 0], color: 0xffd35a },
  ];
  // Two great rings circle the whole bird.
  const cosmicRings = () => [[1.95, 0xff9ae8, [1.25, 0.2, 0]], [2.2, 0x7ae8ff, [1.75, -0.3, 0]]].map(([size, color, rot]) => ({ geo: new THREE.TorusGeometry(size, 0.035, 8, 72), rot, color }));
  const planet = (color, band, ring) => () => [
    { geo: ball, scale: [0.24, 0.24, 0.24], color }, { geo: new THREE.TorusGeometry(0.235, 0.028, 8, 24), rot: [Math.PI / 2, 0, 0], color: band },
    { geo: ball, at: [0.08, 0.13, 0.1], scale: [0.12, 0.07, 0.1], color: band }, { geo: new THREE.TorusGeometry(0.4, 0.05, 6, 32), rot: [1.3, 0.2, 0], scale: [1, 1, 0.25], color: ring },
  ];
  const galaxy = canvasTexture(THREE, 512, 512, (g, w) => {
    const rand = random(31);
    g.translate(w / 2, w / 2);
    const cloud = (x, y, reach, tone, strength) => {
      const fill = g.createRadialGradient(x, y, 0, x, y, reach);
      fill.addColorStop(0, `rgba(${tone},${strength})`);
      fill.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = fill;
      g.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    };
    cloud(0, 0, 250, '40,14,96', 0.95);
    cloud(0, 0, 225, '74,24,150', 0.7);
    list(3, arm => list(46, i => {
      const reach = 18 + i * 4.1;
      const angle = arm * 2.094 + i * 0.085;
      const [x, y] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      cloud(x, y, 27 + i * 0.5, ['170,110,255', '255,120,220', '100,190,255'][(arm + Math.floor(i / 15)) % 3], 0.5 * (1 - i / 62));
      list(3, () => {
        g.fillStyle = `rgba(255,255,255,${0.4 + rand() * 0.6})`;
        const size = 0.8 + rand() * 1.8;
        g.fillRect(x + (rand() - 0.5) * 44, y + (rand() - 0.5) * 44, size, size);
      });
    }));
    cloud(0, 0, 80, '255,240,210', 0.9);
  });
  const galaxyGlow = glowMaterial(galaxy, 0xffffff, 0.95, true, THREE.NormalBlending);
  const wheel = canvasTexture(THREE, 512, 512, (g, w) => {
    g.translate(w / 2, w / 2);
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    [[236, 5], [222, 2], [150, 4], [138, 2]].forEach(([radius, width]) => { g.lineWidth = width; g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2); g.stroke(); });
    list(24, i => {
      g.save();
      g.rotate((i / 24) * Math.PI * 2);
      g.beginPath();
      if (i % 2) g.arc(0, -186, 9, 0, Math.PI * 2);
      else { g.moveTo(-13, -158); g.lineTo(0, -216); g.lineTo(13, -158); }
      g.fill();
      g.restore();
    });
  });
  const wheelGlow = glowMaterial(wheel, 0xffdf7a, 0.85, true, THREE.NormalBlending);

  const crownFits = skin => skin.open || ['none', 'headband', 'shades'].includes(skin.hat);

  function dress({ root, pose, radius, skin, wings }) {
    const add = (parent, key, material, parts, shadows = true) => {
      const piece = mesh(cached(`treasure-${key}`, () => merge(THREE, parts())), material, shadows);
      parent.add(piece);
      return piece;
    };
    add(pose, 'chain', gold, () => [...chainGold(), ...glassesGold()]);
    add(pose, 'chest', gems, chestGems);
    add(pose, 'lenses', lens, lenses);
    const cloak = add(pose, 'cape', velvet, cape);
    wings.forEach((wing, i) => { add(wing, 'wing', gems, wingGems, false).scale.z = i ? -1 : 1; });
    if (crownFits(skin)) {
      const crown = new THREE.Group();
      crown.rotation.z = 0.12;
      add(crown, 'crown', gold, crownGold);
      add(crown, 'crown-gems', gems, crownGems);
      add(crown, 'crown-lining', velvet, () => [{ geo: ball, at: [0, 1.08, 0], scale: [0.56, 0.44, 0.56], color: 0xb0122e }]);
      pose.add(crown);
    }
    const fan = new THREE.Group();
    fan.position.set(-0.7, 0.02, -0.05);
    fan.rotation.y = -0.42;
    add(fan, 'fan', gold, fanGold);
    add(fan, 'fan-enamel', enamel, fanEnamel);
    add(fan, 'fan-gems', gems, fanGems);
    pose.add(fan);

    const lights = [1, -1].map(side => {
      const wing = new THREE.Group();
      wing.position.set(-0.4, 0.25, side * 0.55);
      add(wing, `light-${side}`, holy, () => lightWing(side), false);
      pose.add(wing);
      return wing;
    });
    const ringOfLight = new THREE.Group();
    add(ringOfLight, 'halo', holy, haloRing, false);
    pose.add(ringOfLight);
    const rings = new THREE.Group();
    add(rings, 'cosmic-rings', holy, cosmicRings, false);
    pose.add(rings);
    const spiral = new THREE.Sprite(galaxyGlow);
    spiral.position.z = -radius * 2.6;
    root.add(spiral);
    const sunWheel = new THREE.Sprite(wheelGlow);
    sunWheel.position.z = -radius * 2.2;
    root.add(sunWheel);

    const shine = new THREE.Sprite(halo);
    shine.position.z = -radius * 1.5;
    root.add(shine);

    const orbit = new THREE.Group();
    orbit.scale.setScalar(radius);
    const stone = color => () => [{ geo: brilliant, scale: [0.15, 0.17, 0.15], color }];
    const satellites = [[gems, stone(DIAMOND)], [enamel, planet(0x2f7cff, 0x5ae08a, 0xffe08a)], [gems, stone(RUBY)], [enamel, planet(0xff8a3c, 0xffd08a, 0xff9ae8)]].map(([material, build], i) => {
      const jewel = add(orbit, `orbit-${i}`, material, build, false);
      jewel.userData.phase = (i / 4) * Math.PI * 2;
      return jewel;
    });
    root.add(orbit);

    // Tail tips, crown, pendant and wing catch the light in turn.
    const glints = [[-1.3, 1.75, 0.5], [-1.6, 1.2, 1.2], [0.1, 1.95, 0.2], [PENDANT[0] + 0.15, PENDANT[1] + 0.08, PENDANT[2] + 0.2], [0.45, 1.05, 0.62], [-0.2, 0.12, 1.2], [1.05, 0.42, 0.5], [-1.0, 0.4, 1.7]].map(at => {
      const sprite = new THREE.Sprite(twinkle);
      sprite.position.set(...at);
      sprite.renderOrder = 8;
      pose.add(sprite);
      return sprite;
    });

    let age = 0;
    return {
      // Returns the scale for the whole bird: a pop-in, then larger than life. Its physics size does not change.
      update({ time, step, calm }, speed, puffed) {
        age += step;
        const open = calm ? 1 : Math.min(1, age / 0.5);
        const spring = 1 + Math.sin(open * Math.PI) * 0.28 * (1 - open * 0.4);
        fan.scale.set(1, 0.3 + 0.7 * open * spring, 0.12 + 0.88 * open * spring);
        fan.rotation.x = calm ? 0 : Math.sin(time * 1.7) * 0.05;
        fan.rotation.z = Math.min(0.55, speed * 0.028);
        cloak.rotation.z = calm ? 0 : -Math.min(0.35, speed * 0.02) + Math.sin(time * (speed > 2 ? 16 : 2.2)) * 0.035;
        const size = radius * (calm ? 6.6 : 6.6 + Math.sin(time * 2.4) * 0.5) * open;
        shine.scale.set(size * 1.25, size * 1.25, 1);
        sunWheel.scale.setScalar(Math.max(0.01, radius * 5.4 * open * spring));
        sunWheel.material.rotation = calm ? 0 : -time * 0.5;
        spiral.scale.setScalar(Math.max(0.01, radius * 9.5 * open));
        spiral.material.rotation = calm ? 0 : time * 0.7;
        rings.rotation.set(calm ? 0 : Math.sin(time * 0.9) * 0.35, calm ? 0 : time * 0.8, 0);
        const beat = calm ? 0.1 : Math.sin(time * (speed > 2 ? 13 : 2.6)) * (speed > 2 ? 0.42 : 0.16);
        lights.forEach((wing, i) => {
          wing.rotation.x = (i ? -1 : 1) * (beat + (1 - open) * 1.2);
          wing.scale.setScalar(Math.max(0.01, open * spring));
        });
        ringOfLight.position.set(-0.05, 2.4 + (calm ? 0 : Math.sin(time * 2) * 0.07), 0);
        ringOfLight.rotation.set(calm ? 0.12 : Math.sin(time * 1.3) * 0.14, 0, 0.1);
        shine.material.rotation = calm ? 0 : time * 0.35;
        satellites.forEach((jewel, i) => {
          const angle = jewel.userData.phase + (calm ? 0.6 : time * 1.9);
          jewel.position.set(Math.cos(angle) * 2.2, 0.25 + Math.sin(angle) * 0.6, Math.sin(angle) * 1.6);
          jewel.rotation.set(0.35, calm ? i : time * 3 + i, 0.2);
        });
        glints.forEach((sprite, i) => {
          const pulse = calm ? (i % 3 ? 0 : 0.6) : Math.max(0, Math.sin(time * 2.3 + i * 2.17)) ** 5;
          sprite.scale.setScalar(Math.max(0.001, pulse * (i === 3 ? 1.25 : 0.95)));
        });
        return (0.35 + 0.65 * open * spring) * (puffed ? 1.1 : 1.65);
      },
    };
  }

  return { gold, bodyParts, dress };
}
