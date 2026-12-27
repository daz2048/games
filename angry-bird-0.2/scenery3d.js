import { merge, roundedBox } from './shapes3d.js?v=14';

const HALF = Math.PI / 2;
const list = (count, build) => Array.from({ length: count }, (_, i) => build(i));

// Trees, small plants and landmarks for the settings in biomes3d.js.
export function createScenery(THREE, { ground, scatter, materials }) {
  const ball = new THREE.SphereGeometry(1, 18, 12);
  const leafBall = new THREE.SphereGeometry(1, 10, 6);
  const cone = new THREE.ConeGeometry(1, 1, 14);
  const tube = new THREE.CylinderGeometry(1, 1, 1, 14);
  const rock = new THREE.IcosahedronGeometry(1, 1);
  const gem = new THREE.OctahedronGeometry(1, 0);
  const dome = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, HALF);
  const pyramid = new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4);
  const box = (width, height, depth, bevel = 2) => roundedBox(THREE, width, height, depth, bevel);
  const part = (geo, at, scale, color = 0xffffff, rot = [0, 0, 0]) => ({ geo, at, scale, color, rot });
  const block = (width, height, depth, at, color, rot) => part(box(width, height, depth), at, [1, 1, 1], color, rot);

  // A limb starting at [x, y, z], leaning by `lean` and pointing around the trunk by `turn`.
  const limb = ([x, y, z], length, lean, turn, thickness, color) => {
    const out = Math.sin(lean) * length * 0.5;
    return part(tube, [x + Math.cos(turn) * out, y + Math.cos(lean) * length * 0.5, z + Math.sin(turn) * out], [thickness, length, thickness], color, [Math.sin(turn) * lean, 0, -Math.cos(turn) * lean]);
  };

  // ---------- trees: about one unit tall, tinted per copy ----------
  const TREES = {
    gnarled: () => [
      part(new THREE.CylinderGeometry(0.07, 0.17, 1, 9), [0, 0.5, 0], [1, 1, 1], 0x8a7a70),
      ...list(5, i => part(cone, [Math.cos(i * 1.26) * 0.15, 0.06, Math.sin(i * 1.26) * 0.15], [0.07, 0.3, 0.07], 0x8a7a70, [Math.sin(i * 1.26) * -0.9, 0, Math.cos(i * 1.26) * 0.9])),
      limb([0, 0.62, 0], 0.5, 0.95, 0.4, 0.035, 0x8a7a70), limb([0, 0.7, 0], 0.46, 0.9, 2.9, 0.035, 0x8a7a70),
      ...[[0, 1.2, 0, 0.42], [0.36, 0.98, 0.1, 0.27], [-0.36, 1.02, 0.08, 0.29], [0.12, 1.48, 0, 0.27]].map(([x, y, z, size]) => part(rock, [x, y, z], [size, size * 0.72, size])),
    ],
    snowpine: () => [
      part(tube, [0, 0.2, 0], [0.07, 0.4, 0.07], 0x8a6a50),
      ...[[0.42, 0.6, 0.55], [0.33, 0.54, 0.88], [0.22, 0.48, 1.2]].flatMap(([radius, height, y]) => [
        part(cone, [0, y, 0], [radius, height, radius], 0x3f8268), part(cone, [0, y + height * 0.17, 0], [radius * 0.74, height * 0.72, radius * 0.74], 0xffffff),
      ]),
    ],
    cactus: () => [
      part(tube, [0, 0.55, 0], [0.13, 1.1, 0.13]), part(ball, [0, 1.1, 0], [0.13, 0.13, 0.13]),
      ...[[1, 0.55, 0.36], [-1, 0.42, 0.46]].flatMap(([side, y, height]) => [
        part(tube, [side * 0.2, y, 0], [0.085, 0.36, 0.085], 0xffffff, [0, 0, HALF]), part(ball, [side * 0.36, y, 0], [0.09, 0.09, 0.09]),
        part(tube, [side * 0.36, y + height / 2, 0], [0.085, height, 0.085]), part(ball, [side * 0.36, y + height, 0], [0.085, 0.085, 0.085]),
      ]),
      part(ball, [0, 1.24, 0], [0.09, 0.06, 0.09], 0xffc0ff),
    ],
    palm: () => [
      ...list(6, i => part(new THREE.CylinderGeometry(0.045, 0.058, 0.2, 9), [i * i * 0.011, 0.09 + i * 0.18, 0], [1, 1, 1], i % 2 ? 0xa67c4e : 0x94693f, [0, 0, -i * 0.05])),
      ...list(8, i => {
        const a = i * 0.785;
        return part(leafBall, [0.28 + Math.cos(a) * 0.3, 1.1 - (i % 2) * 0.05, Math.sin(a) * 0.3], [0.38, 0.03, 0.1], i % 2 ? 0x3f9a44 : 0x58b84e, [0, -a, -0.42]);
      }),
      ...list(3, i => part(leafBall, [0.28 + Math.cos(i * 2.1) * 0.07, 1.04, Math.sin(i * 2.1) * 0.07], [0.055, 0.055, 0.055], 0x6a4526)),
    ],
    lollipop: () => [
      part(tube, [0, 0.4, 0], [0.035, 0.8, 0.035], 0xffffff), part(ball, [0, 1.05, 0], [0.42, 0.42, 0.13]),
      ...[0.33, 0.21, 0.09].map(radius => part(new THREE.TorusGeometry(radius, 0.032, 8, 30), [0, 1.05, 0.1], [1, 1, 1], 0xffffff)),
    ],
    dead: () => [
      part(new THREE.CylinderGeometry(0.05, 0.12, 1, 8), [0, 0.5, 0], [1, 1, 1]),
      limb([0, 0.55, 0], 0.55, 0.8, 0.2, 0.035), limb([0, 0.7, 0], 0.5, 0.75, 3, 0.032), limb([0, 0.95, 0], 0.45, 0.35, 0.6, 0.032), limb([0, 0.95, 0], 0.4, 0.5, 3.6, 0.026),
      limb([0.36, 0.9, 0.07], 0.3, 0.2, 0, 0.018), limb([-0.3, 1.02, 0.04], 0.28, 0.1, 3, 0.018), limb([0.2, 0.74, 0.04], 0.3, 1.25, 0.2, 0.018),
    ],
    boulder: () => [part(rock, [0, 0.35, 0], [0.62, 0.5, 0.55]), part(rock, [0.55, 0.2, 0.15], [0.32, 0.28, 0.32], 0xe4e4e4), part(rock, [-0.5, 0.16, 0.25], [0.26, 0.22, 0.26], 0xf2f2f2)],
    coral: () => [
      ...[[0, 0.15, 0, 0.9], [0.4, 0, 0.12, 0.72], [-0.42, 3.1, 0.1, 0.78], [0.75, 0.6, 0, 0.5], [-0.8, 2.6, 0, 0.5]].map(([lean, turn, , length]) => limb([0, 0, 0], length, Math.abs(lean), turn, 0.065)),
      ...[[0, 0.95, 0], [0.3, 0.7, 0], [-0.34, 0.74, 0], [0.34, 0.38, 0.1], [-0.36, 0.36, 0.1]].map(at => part(leafBall, at, [0.13, 0.13, 0.13], 0xfff0f0)),
      part(new THREE.TorusGeometry(0.24, 0.07, 8, 20, Math.PI), [0.1, 0.12, 0.26], [1, 1.3, 1]),
    ],
    crystal: () => [[0, 0.6, 0, 0.2, 0.78, 0], [0.24, 0.36, 0.08, 0.14, 0.52, -0.42], [-0.24, 0.4, 0.05, 0.15, 0.56, 0.4], [0.06, 0.26, 0.24, 0.12, 0.36, -0.12]].map(([x, y, z, radius, height, lean]) => part(gem, [x, y, z], [radius, height, radius], 0xffffff, [0, 0.4, lean])),
    acacia: () => [
      limb([0, 0, 0], 0.7, 0.12, 0, 0.05, 0x9a7350), limb([0.08, 0.6, 0], 0.4, 0.7, 0.2, 0.032, 0x9a7350), limb([0.06, 0.6, 0], 0.4, 0.65, 3, 0.032, 0x9a7350),
      ...[[0.05, 1.02, 0, 0.62], [0.42, 0.93, 0.1, 0.36], [-0.38, 0.95, 0.06, 0.38]].map(([x, y, z, size]) => part(rock, [x, y, z], [size, size * 0.22, size * 0.8])),
    ],
    toadstool: () => [
      part(new THREE.CylinderGeometry(0.1, 0.15, 0.8, 14), [0, 0.4, 0], [1, 1, 1], 0xfff4e0), part(ball, [0, 0.76, 0], [0.5, 0.06, 0.5], 0xffeedd), part(dome, [0, 0.76, 0], [0.54, 0.44, 0.54]),
      ...list(7, i => part(leafBall, [Math.cos(i * 0.9) * 0.42, 0.98, Math.sin(i * 0.9) * 0.42], [0.08, 0.075, 0.08])),
    ],
    tower: () => [part(box(0.5, 1.9, 0.5, 0.02), [0, 0.95, 0], [1, 1, 1]), part(box(0.34, 0.2, 0.34, 0.02), [0, 2, 0], [1, 1, 1], 0xd0d0e0), part(tube, [0.08, 2.25, 0], [0.012, 0.34, 0.012], 0xffffff)],
    puff: () => [[0, 0.35, 0, 0.42], [0.4, 0.24, 0.05, 0.28], [-0.4, 0.26, 0, 0.3], [0.16, 0.66, 0, 0.3], [-0.2, 0.58, 0.05, 0.26]].map(([x, y, z, size]) => part(ball, [x, y, z], [size, size * 0.85, size])),
    gemtree: () => [
      part(tube, [0, 0.35, 0], [0.06, 0.7, 0.06], 0xffc233), limb([0, 0.5, 0], 0.4, 0.7, 0, 0.03, 0xffc233), limb([0, 0.5, 0], 0.4, 0.7, 3.1, 0.03, 0xffc233),
      ...[[0, 1.1, 0, 0.32], [0.34, 0.88, 0.06, 0.22], [-0.34, 0.9, 0.06, 0.22], [0.18, 1.36, 0, 0.17], [-0.2, 1.3, 0.05, 0.18]].map(([x, y, z, size]) => part(gem, [x, y, z], [size, size * 1.15, size], 0xffffff, [0, x * 2, x])),
    ],
  };
  const pane = new THREE.PlaneGeometry(0.075, 0.09);
  const TREE_LIGHTS = {
    tower: () => list(30, i => i).filter(i => (i * 7) % 5 !== 0).map(i => part(pane, [-0.17 + (i % 4) * 0.113, 0.3 + Math.floor(i / 4) * 0.2, 0.254], [1, 1, 1], i % 3 ? 0xffd98a : 0x7af0ff)),
  };

  const BLOOMS = {
    glowshroom: () => [part(tube, [0, 0.35, 0], [0.09, 0.7, 0.09], 0xd8e8e0), part(dome, [0, 0.62, 0], [0.42, 0.4, 0.42]), part(tube, [0.4, 0.2, 0.1], [0.06, 0.4, 0.06], 0xd8e8e0), part(dome, [0.4, 0.36, 0.1], [0.25, 0.24, 0.25])],
    crystal: () => [part(gem, [0, 0.45, 0], [0.2, 0.6, 0.2]), part(gem, [0.26, 0.26, 0.05], [0.13, 0.36, 0.13], 0xe8e8ff, [0, 0, -0.4])],
    shell: () => [part(dome, [0, 0.02, 0], [0.55, 0.4, 0.45]), ...list(5, i => part(ball, [Math.cos(0.5 + i * 0.54) * 0.3, 0.24, 0.34 * Math.sin(0.5 + i * 0.54)], [0.06, 0.18, 0.12], 0xf0d8d0))],
  };

  // ---------- landmarks ----------
  const still = () => {};
  const { prop, glowing, gloss } = materials;
  function place(group, parts, at, { turn = 0, scale = 1, material = prop } = {}) {
    const mesh = new THREE.Mesh(merge(THREE, parts), material);
    mesh.position.set(at[0], ground + at[1], at[2]);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(scale);
    group.add(mesh);
    return mesh;
  }

  const LANDMARKS = {
    eyes(group) {
      place(group, [
        part(new THREE.CylinderGeometry(34, 62, 210, 11), [0, 105, 0], [1, 1, 1], 0x4a3a34),
        ...list(6, i => part(cone, [Math.cos(i) * 52, 14, Math.sin(i) * 52], [18, 74, 18], 0x4a3a34, [Math.sin(i) * -0.9, 0, Math.cos(i) * 0.9])),
        part(tube, [66, 178, 0], [11, 120, 11], 0x4a3a34, [0, 0, -1]), part(tube, [-62, 190, 0], [10, 116, 10], 0x4a3a34, [0, 0, 0.9]),
        ...[[0, 246, 0, 82], [96, 216, 0, 54], [-94, 230, 0, 58]].map(([x, y, z, size]) => part(rock, [x, y, z], [size, size * 0.66, size], 0x1c5238)),
      ], [-150, -4, -580]);
      place(group, [part(ball, [0, 34, 48], [17, 30, 8], 0xffb84a), part(ball, [0, 110, 40], [9, 12, 6], 0xffb84a)], [-150, -4, -580], { material: glowing });
      const eyes = [[-390, 62, -330], [-290, 96, -420], [-40, 70, -390], [70, 104, -450], [190, 58, -350], [330, 92, -430], [440, 66, -360]].map(([x, y, z], i) => {
        return place(group, [-1, 1].flatMap(side => [part(ball, [side * 6, 0, 0], [4.6, 5, 2], i % 2 ? 0xffe14a : 0xff8a3a), part(ball, [side * 6, 0, 2], [1.4, 3.6, 1], 0x120806)]), [x, y, z], { material: glowing });
      });
      return ({ time, calm }) => eyes.forEach((pair, i) => { pair.scale.y = !calm && (time + i * 1.3) % 4.2 < 0.16 ? 0.08 : 1; });
    },
    snowman(group) {
      place(group, [
        part(ball, [0, 30, 0], [36, 33, 36]), part(ball, [0, 78, 0], [27, 25, 27]), part(ball, [0, 116, 0], [20, 19, 20]),
        part(cone, [0, 116, 28], [4, 24, 4], 0xff8a2a, [HALF, 0, 0]), ...[-7, 7].map(x => part(ball, [x, 122, 18], [2.6, 2.8, 2], 0x20222a)),
        ...[88, 76, 64].map(y => part(ball, [0, y, 26], [3, 3, 2.4], 0x20222a)), part(tube, [0, 99, 0], [21, 8, 21], 0xe0344a), part(tube, [0, 134, 0], [23, 3, 23], 0x22242e), part(tube, [0, 146, 0], [15, 24, 15], 0x22242e),
        ...[-1, 1].map(side => part(tube, [side * 42, 88, 0], [2, 46, 2], 0x6a4a30, [0, 0, side * -1])),
      ], [-190, -4, -330], { turn: 0.2 });
      place(group, [part(dome, [0, 0, 0], [72, 62, 72], 0xe4f2fc), part(tube, [0, 20, 62], [24, 40, 24], 0xd2e6f4, [HALF, 0, 0]), part(tube, [0, 18, 83], [17, 1, 17], 0x4a6a88, [HALF, 0, 0]),
        ...[18, 38].map(y => part(new THREE.TorusGeometry(Math.sqrt(1 - (y / 62) ** 2) * 72, 1.2, 6, 40), [0, y, 0], [1, 1, 1], 0xb4d0e4, [HALF, 0, 0]))], [40, 0, -440]);
      return still;
    },
    lighthouse(group) {
      place(group, [
        ...list(6, i => part(new THREE.CylinderGeometry(30 - i * 2, 32 - i * 2, 32, 18), [0, 16 + i * 32, 0], [1, 1, 1], i % 2 ? 0xffffff : 0xe23b3b)),
        part(tube, [0, 196, 0], [27, 6, 27], 0x33404e), part(cone, [0, 238, 0], [24, 26, 24], 0xe23b3b), ...list(7, i => part(rock, [Math.cos(i * 0.9) * 48, 0, Math.sin(i * 0.9) * 30], [24, 16, 20], 0x8a8f98)),
      ], [-170, 4, -640]);
      place(group, [part(tube, [0, 212, 0], [15, 26, 15], 0xffe9a0)], [-170, 4, -640], { material: glowing });
      place(group, [part(tube, [0, 38, 0], [1.6, 80, 1.6], 0xffffff), ...list(8, i => part(new THREE.ConeGeometry(1, 1, 3, 1, false, i * 0.785, 0.785), [0, 78, 0], [46, 22, 46], i % 2 ? 0xffffff : 0xff6a4a)), block(60, 3, 26, [38, 2, 22], 0x3fb8ff)], [70, 0, -190]);
      const boat = place(group, [part(ball, [0, 0, 0], [36, 12, 13], 0xa8623a), part(tube, [0, 40, 0], [1.4, 74, 1.4], 0x6a4526), part(new THREE.ConeGeometry(1, 1, 3), [14, 44, 0], [24, 56, 2], 0xffffff)], [230, 18, -1000], { scale: 1.6 });
      return ({ time, calm }) => { if (!calm) { boat.rotation.z = Math.sin(time * 0.9) * 0.06; boat.position.x = 230 + Math.sin(time * 0.08) * 90; } };
    },
    pyramids(group) {
      [[-190, -900, 330, 260], [120, -1080, 260, 200], [-460, -1040, 220, 170]].forEach(([x, z, size, height]) => place(group, [part(pyramid, [0, height / 2, 0], [size * 0.7, height, size * 0.7], 0xe8bd70)], [x, 30, z], { turn: 0.5, material: materials.foliage }));
      place(group, [part(ball, [0, 12, 0], [30, 15, 13], 0xc99a58), part(ball, [-6, 28, 0], [9, 12, 9], 0xc99a58), part(ball, [10, 28, 0], [9, 12, 9], 0xc99a58), part(tube, [32, 26, 0], [4, 36, 4], 0xc99a58, [0, 0, -0.5]), part(ball, [44, 42, 0], [11, 6, 6], 0xc99a58),
        ...[-18, -8, 10, 20].map((x, i) => part(tube, [x, -12, i % 2 ? 5 : -5], [2.6, 34, 2.6], 0xb48648))], [60, 30, -330], { scale: 1.2 });
      return still;
    },
    candyhouse(group) {
      const icing = 0xfff6fa;
      place(group, [
        block(120, 80, 80, [0, 40, 0], 0xb5713c), ...[-1, 1].map(side => block(92, 12, 96, [side * 36, 104, 0], 0x8a4f2a, [0, 0, side * -0.72])), ...[-1, 1].map(side => block(92, 5, 100, [side * 38, 112, 0], icing, [0, 0, side * -0.72])),
        block(26, 48, 6, [0, 24, 42], 0xff7fb4), ...[-38, 38].map(x => block(22, 22, 6, [x, 46, 42], 0x9ae4ff)), ...list(7, i => part(ball, [-54 + i * 18, 80, 42], [7, 7, 5], [0xff5a7a, 0xffd34d, 0x6fc8ff, 0x8ae070][i % 4])),
      ], [-160, -4, -520], { turn: 0.25 });
      const cane = tint => [...list(7, i => part(tube, [0, 9 + i * 16, 0], [7, 16.4, 7], i % 2 ? 0xffffff : tint)), ...list(7, i => part(ball, [18 - Math.cos(i * 0.5) * 18, 118 + Math.sin(i * 0.5) * 18, 0], [7.6, 7.6, 7.6], i % 2 ? tint : 0xffffff))];
      [[-60, -330, 0xe8344a], [50, -400, 0x38b86a], [-400, -340, 0xe8344a], [420, -380, 0x38b86a]].forEach(([x, z, tint]) => place(group, cane(tint), [x, -4, z]));
      return still;
    },
    graves(group, rand) {
      place(group, [
        block(130, 110, 80, [0, 55, 0], 0x54486a), ...[-1, 1].map(side => block(100, 10, 96, [side * 38, 138, 0], 0x2e2644, [0, 0, side * -0.8])), block(38, 120, 38, [-58, 120, 0], 0x4c4062), part(pyramid, [-58, 212, 0], [34, 66, 34], 0x2e2644), block(24, 50, 6, [10, 25, 42], 0x2a2038),
      ], [-160, 6, -600], { turn: 0.2 });
      place(group, [[-34, 66], [40, 66], [-58, 150]].map(([x, y]) => block(16, 24, 4, [x, y, 44], 0xffb84a)), [-160, 6, -600], { turn: 0.2, material: glowing });
      const stone = merge(THREE, [block(22, 26, 6, [0, 12, 0], 0xffffff), part(tube, [0, 25, 0], [11, 6, 11], 0xffffff, [HALF, 0, 0]), block(12, 2.4, 1, [0, 24, 3.4], 0x8a8a94), block(2.4, 12, 1, [0, 22, 3.4], 0x8a8a94)]);
      group.add(scatter(stone, prop, [[-250, -140], [-205, -190], [-70, -150], [-15, -210], [60, -160], [130, -230], [330, -170], [430, -150]].map(([x, z]) => ({ at: [x, ground - 2, z], scale: 0.9 + rand() * 0.5, turn: (rand() - 0.5) * 0.5, tint: [0x9a9cac, 0x80849a][Math.floor(rand() * 2)] })), true));
      return still;
    },
    temple(group) {
      const steps = list(5, i => block(230 - i * 40, 32, 130 - i * 20, [0, 16 + i * 32, 0], i % 2 ? 0x9aa07a : 0x868e6c));
      place(group, [...steps, block(56, 44, 40, [0, 182, 0], 0x9aa07a), block(74, 12, 54, [0, 208, 0], 0x868e6c), block(22, 30, 6, [0, 175, 20], 0x2c3424), ...list(5, i => block(34, 10, 14, [0, 6 + i * 32, 74 - i * 10], 0xb4b890)),
        ...list(8, i => part(ball, [-100 + i * 29, 40 + (i % 3) * 44, 48], [15, 9, 10], 0x3f9a44))], [-160, -4, -640], { turn: 0.12 });
      return still;
    },
    volcano(group) {
      place(group, [part(new THREE.CylinderGeometry(70, 330, 420, 16), [0, 210, 0], [1, 1, 1], 0x4a3036), part(new THREE.TorusGeometry(70, 13, 8, 24), [0, 420, 0], [1, 1, 1], 0x5a3a3c, [HALF, 0, 0])], [-150, -10, -1200], { material: materials.foliage });
      const lava = place(group, [part(tube, [0, 419, 0], [66, 6, 66], 0xffa02a), ...[[-0.5, 260], [0.1, 340], [0.62, 220]].flatMap(([a, length]) => list(Math.floor(length / 22), i => {
        const radius = 74 + (i * 22) * 0.63;
        const angle = a + Math.sin(i * 0.9) * 0.07;
        return part(ball, [Math.sin(angle) * radius, 412 - i * 22, Math.cos(angle) * radius], [13 + (i % 3) * 3, 17, 10], i % 2 ? 0xff6a1a : 0xff8c24);
      }))], [-150, -10, -1200], { material: glowing.clone() });
      const plume = list(7, i => part(rock, [Math.sin(i * 1.7) * 26 + i * 16, 470 + i * 38, 0], [44 + i * 13, 34 + i * 9, 44 + i * 10], i % 2 ? 0x4a3438 : 0x5c4244));
      place(group, plume, [-150, -10, -1230]);
      place(group, list(4, i => part(ball, [i * 74, 0, Math.sin(i) * 16], [52, 1.6, 15], 0xff7a1f)), [-190, 0, -190], { material: glowing });
      return ({ time, calm }) => { lava.material.color.setScalar(calm ? 1 : 0.92 + Math.sin(time * 1.6) * 0.08); };
    },
    shipwreck(group) {
      place(group, [
        part(ball, [0, 26, 0], [130, 46, 38], 0x6a4a34), block(200, 8, 62, [0, 54, 0], 0x82603f), block(60, 40, 60, [-88, 74, 0], 0x6a4a34), part(tube, [10, 130, 0], [5, 160, 5], 0x54392a, [0, 0, 0.12]), part(tube, [70, 104, 0], [4, 104, 4], 0x54392a, [0, 0, -0.2]), block(92, 4, 4, [6, 162, 0], 0x54392a, [0, 0, 0.12]),
        ...[-60, -20, 20, 60].map(x => part(tube, [x, 34, 36], [8, 6, 8], 0x20343c, [HALF, 0, 0])), part(new THREE.ConeGeometry(1, 1, 3), [20, 124, 2], [36, 60, 2], 0xb8c4b0, [0, 0, 0.3]),
      ], [-150, 6, -560], { turn: 0.3 }).rotation.z = 0.1;
      const fish = merge(THREE, [part(ball, [0, 0, 0], [12, 7, 4]), part(new THREE.ConeGeometry(1, 1, 3), [-15, 0, 0], [7, 11, 2], 0xffffff, [0, 0, -HALF]), part(ball, [7, 2, 3.4], [1.8, 1.8, 1], 0x15151c)]);
      const colors = [0xffa02a, 0xffe04a, 0xff6f9a, 0x6af0ff];
      const schools = list(3, k => {
        const school = scatter(fish, prop, list(7, i => ({ at: [(i % 4) * -40 + (i % 2) * 14, Math.floor(i / 2) * 20, i * 7], scale: 0.8 + (i % 3) * 0.25, tint: colors[(k + (i % 2)) % 4] })));
        school.position.set(-300 + k * 260, ground + 150 + k * 62, -260 - k * 90);
        group.add(school);
        return school;
      });
      return ({ step, time, calm }) => {
        if (calm) return;
        schools.forEach((school, k) => {
          school.position.x += step * (30 + k * 12);
          if (school.position.x > 820) school.position.x = -760;
          school.position.y = ground + 150 + k * 62 + Math.sin(time * 0.8 + k) * 12;
        });
      };
    },
    pagoda(group) {
      const red = 0xd0453a;
      place(group, list(4, i => i).flatMap(i => [block(104 - i * 18, 44, 84 - i * 14, [0, 22 + i * 58, 0], 0xfbeedd), part(pyramid, [0, 54 + i * 58, 0], [104 - i * 17, 30, 88 - i * 14], 0x3c4a62), ...[-1, 1].map(side => block(6, 44, 6, [side * (48 - i * 9), 22 + i * 58, 42 - i * 7], red))]).concat(part(tube, [0, 262, 0], [2.4, 50, 2.4], 0xffc933)), [-170, -4, -640], { turn: 0.3 });
      place(group, [...[-38, 38].map(x => part(tube, [x, 48, 0], [5.4, 100, 5.4], red)), block(116, 10, 12, [0, 102, 0], red), block(130, 7, 15, [0, 110, 0], 0x2c2f3c), block(92, 7, 8, [0, 80, 0], red)], [40, -2, -300]);
      return still;
    },
    stalactites(group, rand) {
      group.add(scatter(merge(THREE, [part(cone, [0, -0.5, 0], [0.16, 1, 0.16], 0xffffff, [Math.PI, 0, 0])]), materials.foliage, list(46, i => {
        const z = -500 - rand() * 700;
        return { at: [-1100 + i * 48, 270 + (-z / 1100) * 190 + 40, z], scale: [170 + rand() * 190, 120 + rand() * 230, 200], tint: [0x4a3a80, 0x3c2e6c, 0x5a4896][i % 3] };
      })));
      place(group, [[0, 100, 0, 34, 130, 0, 0x6ae8ff], [54, 66, 10, 24, 88, -0.4, 0xc88aff], [-54, 72, 8, 26, 94, 0.36, 0xff8ad8], [24, 40, 34, 18, 56, -0.2, 0x8affc8], [-28, 36, 36, 16, 50, 0.24, 0x6ae8ff]].map(([x, y, z, radius, height, lean, color]) => part(gem, [x, y, z], [radius, height, radius], color, [0, 0.5, lean])), [-160, -6, -430], { material: gloss });
      return still;
    },
    giraffes(group) {
      const hide = 0xe8b04a;
      const spot = 0xa8682a;
      const giraffe = [
        part(ball, [0, 78, 0], [30, 19, 14], hide), part(tube, [34, 122, 0], [6, 84, 6], hide, [0, 0, -0.28]), part(ball, [51, 164, 0], [15, 7.5, 7], hide, [0, 0, -0.25]), ...[-3, 3].map(z => part(tube, [44, 175, z], [1.4, 12, 1.4], spot)),
        ...[-20, -12, 14, 22].map((x, i) => part(tube, [x, 34, i % 2 ? 6 : -6], [3.6, 70, 3.6], hide)), part(tube, [-31, 70, 0], [1.4, 34, 1.4], spot, [0, 0, -0.2]),
        ...list(8, i => part(ball, [-20 + (i % 4) * 13, 72 + Math.floor(i / 4) * 12, 12], [4.6, 4, 3], spot)), ...list(4, i => part(ball, [27 + i * 5.4, 100 + i * 17, 5], [3, 4.4, 2.4], spot)),
      ];
      place(group, giraffe, [-190, 0, -360]);
      place(group, giraffe, [-70, 4, -430], { scale: 0.8, turn: Math.PI - 0.3 });
      place(group, giraffe, [80, 2, -400], { scale: 0.55 });
      return still;
    },
    rocket(group) {
      place(group, [
        part(tube, [0, 90, 0], [27, 120, 27], 0xf4f6fa), part(cone, [0, 182, 0], [27, 64, 27], 0xe8453c), part(tube, [0, 50, 0], [27.6, 14, 27.6], 0xe8453c), part(tube, [0, 114, 25], [12, 6, 12], 0x33507a, [HALF, 0, 0]), part(tube, [0, 114, 27], [8.6, 5, 8.6], 0x8fe4ff, [HALF, 0, 0]),
        part(new THREE.CylinderGeometry(14, 22, 20, 16), [0, 22, 0], [1, 1, 1], 0x5a6478), ...list(3, i => block(40, 58, 5, [Math.cos(i * 2.09 + 0.5) * 36, 30, Math.sin(i * 2.09 + 0.5) * 36], 0xe8453c, [0, -i * 2.09 - 0.5, 0])),
      ], [-170, -2, -480], { turn: 0.2 });
      const crater = part(new THREE.TorusGeometry(1, 0.2, 8, 30), [0, 0, 0], [1, 1, 1], 0x9a9eae, [HALF, 0, 0]);
      [[60, -170, 50], [-330, -230, 40], [350, -260, 62], [20, -330, 70]].forEach(([x, z, size]) => place(group, [crater, part(tube, [0, 0.02, 0], [0.9, 0.02, 0.9], 0x6a6e82)], [x, -1, z], { scale: size }));
      const planet = place(group, [part(ball, [0, 0, 0], [250, 250, 250], 0x3f8fe0), ...[[-90, 90, 160], [100, 20, 200], [-40, -110, 190], [60, 150, 130]].map(([x, y, z], i) => part(ball, [x, y, z], [96, 62, 70], i % 2 ? 0x5ac070 : 0x6ad080)), part(new THREE.TorusGeometry(360, 14, 6, 60), [0, 0, 0], [1, 1, 0.3], 0xffe0a0, [1.25, 0.25, 0])], [760, 900, -3600], { material: materials.space });
      return ({ step, calm }) => { if (!calm) planet.rotation.y += step * 0.02; };
    },
    shroomhouse(group) {
      place(group, [
        part(new THREE.CylinderGeometry(42, 58, 110, 20), [0, 55, 0], [1, 1, 1], 0xfff0dc), part(ball, [0, 108, 0], [106, 12, 106], 0xffdcc0), part(dome, [0, 108, 0], [112, 92, 112], 0xe23b3b),
        ...list(9, i => part(ball, [Math.cos(i * 0.7) * 88, 150 + (i % 2) * 14, Math.sin(i * 0.7) * 88], [17, 15, 17], 0xffffff)), part(ball, [0, 30, 54], [17, 32, 6], 0x7a4a28), part(ball, [6, 28, 60], [2, 2, 2], 0xffd34d), block(16, 40, 16, [58, 190, -10], 0x9a8478),
      ], [-160, -4, -520]);
      place(group, [-28, 28].map(x => part(ball, [x, 76, 44], [10, 10, 5], 0xffe08a)), [-160, -4, -520], { material: glowing });
      return still;
    },
    stilthut(group) {
      place(group, [
        ...[[-46, 30], [46, 30], [-46, -30], [46, -30]].map(([x, z]) => part(tube, [x, 34, z], [4.6, 84, 4.6], 0x5a4632)), block(120, 8, 84, [0, 76, 0], 0x7a6042), block(88, 56, 62, [0, 108, 0], 0x6e5638),
        part(pyramid, [0, 160, 0], [92, 56, 72], 0x8a7a3e), block(20, 40, 5, [-20, 100, 32], 0x3a2c1c), ...list(7, i => block(26, 3, 5, [-20, 8 + i * 10, 46], 0x7a6042)),
      ], [-160, 6, -520], { turn: 0.25 });
      place(group, [block(18, 18, 4, [22, 112, 33], 0xffc85a), part(ball, [58, 104, 34], [6, 8, 6], 0xffc85a)], [-160, 6, -520], { turn: 0.25, material: glowing });
      group.add(scatter(merge(THREE, [part(tube, [0, 0, 0], [1, 0.06, 1], 0xffffff)]), prop, list(16, i => ({ at: [-620 + i * 84, ground + 15.4, -580 - (i % 4) * 60], scale: 17 + (i % 3) * 5, tint: 0x6fae4a }))));
      return still;
    },
    aurora(group) {
      const color = new THREE.Color();
      const ribbons = [[0x3affa0, -3300, 900, 0], [0x4ad0ff, -3500, 1120, 1.7], [0xb06aff, -3700, 1330, 3.1]].map(([hex, z, y, phase]) => {
        const geometry = new THREE.PlaneGeometry(5600, 760, 90, 6);
        const { position } = geometry.attributes;
        const colors = new Float32Array(position.count * 3);
        for (let i = 0; i < position.count; i += 1) {
          const x = position.getX(i);
          const t = position.getY(i) / 760 + 0.5;
          const strength = Math.min(1, t * 6) * (1 - t) * (0.45 + 0.3 * Math.sin(x * 0.006 + phase) + 0.15 * Math.sin(x * 0.021 + phase));
          color.set(hex).multiplyScalar(Math.max(0, strength)).toArray(colors, i * 3);
          position.setY(i, position.getY(i) + Math.sin(x * 0.0021 + phase) * 170 + Math.sin(x * 0.006 + phase) * 46);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const ribbon = new THREE.Mesh(geometry, materials.aurora);
        ribbon.position.set(0, y, z);
        group.add(ribbon);
        return ribbon;
      });
      place(group, [part(dome, [0, 0, 0], [76, 64, 76], 0xcfe8f6), part(tube, [0, 20, 64], [24, 40, 24], 0xb8d8ec, [HALF, 0, 0])], [-150, 0, -400]);
      place(group, [part(tube, [0, 18, 85], [16, 1, 16], 0xffc05a, [HALF, 0, 0])], [-150, 0, -400], { material: glowing });
      return ({ time, calm }) => { if (!calm) ribbons.forEach((ribbon, i) => { ribbon.position.x = Math.sin(time * 0.12 + i * 2) * 240; }); };
    },
    wheel(group) {
      const colors = [0xff5ac8, 0x4af0ff, 0xffe04a, 0x7aff9a];
      place(group, [-1, 1].map(side => part(tube, [side * 44, 78, -8], [5, 176, 5], 0x6a62a8, [0, 0, side * 0.5])), [-150, -2, -560]);
      const wheel = place(group, [
        part(new THREE.TorusGeometry(108, 3.4, 8, 60), [0, 0, 0], [1, 1, 1], 0xff5ac8), part(new THREE.TorusGeometry(78, 2.2, 8, 50), [0, 0, 0], [1, 1, 1], 0x4af0ff), part(ball, [0, 0, 4], [11, 11, 6], 0xffe04a),
        ...list(6, i => part(tube, [0, 0, 0], [1.4, 216, 1.4], 0xb8a8ff, [0, 0, i * 0.5236])), ...list(12, i => part(ball, [Math.cos(i * 0.5236) * 108, Math.sin(i * 0.5236) * 108, 4], [9, 9, 7], colors[i % 4])),
      ], [-150, 156, -560], { material: glowing });
      return ({ step, calm }) => { if (!calm) wheel.rotation.z += step * 0.16; };
    },
    rainbow(group) {
      place(group, [0xff5a6a, 0xffa04a, 0xffe25a, 0x6ade7a, 0x5ab8ff, 0xb07aff].map((color, i) => part(new THREE.TorusGeometry(760 - i * 30, 15.5, 8, 80, Math.PI), [0, 0, 0], [1, 1, 0.3], color)), [-60, -60, -1500], { material: materials.rainbow });
      const wall = 0xf4f0ff;
      place(group, [block(170, 74, 60, [0, 37, 0], wall), ...[[-88, 120, 0xff9ac8], [88, 134, 0x8fc6ff], [0, 180, 0xffd86a]].flatMap(([x, height, roof]) => [part(tube, [x, height / 2, 0], [27, height, 27], wall), part(cone, [x, height + 28, 0], [35, 58, 35], roof), part(ball, [x, height - 26, 26], [6, 10, 3], 0x6a8ad0)]), part(ball, [0, 22, 30], [16, 30, 5], 0xb48a5a)], [-160, 10, -560]);
      return still;
    },
    goldruins(group) {
      const gold = 0xffc02e;
      const old = 0xc88a20;
      const { gold: metal } = materials;
      // A cracked monument with the letter M, sinking into the dunes.
      place(group, [
        block(44, 210, 40, [-84, 105, 0], gold), block(44, 210, 40, [84, 105, 0], gold), block(40, 150, 38, [-42, 148, 0], old, [0, 0, 0.55]), block(40, 150, 38, [42, 148, 0], old, [0, 0, -0.55]), block(260, 26, 80, [0, 8, 0], old),
      ], [-150, -16, -560], { turn: 0.25, material: metal }).rotation.z = 0.09;
      const column = (height, broken) => [part(tube, [0, height / 2, 0], [15, height, 15], gold), block(42, 10, 42, [0, 5, 0], old), broken ? part(rock, [3, height, 0], [16, 9, 15], old) : block(42, 11, 42, [0, height + 4, 0], old)];
      [[-420, -330, 150, false], [-350, -360, 74, true], [40, -340, 128, true], [130, -420, 170, false], [330, -400, 90, true]].forEach(([x, z, height, broken]) => place(group, column(height, broken), [x, -5, z], { material: metal }));
      place(group, [part(tube, [0, 13, 0], [14, 130, 14], old, [0, 0, HALF])], [-20, -4, -230], { turn: 0.4, material: metal });
      // A giant fallen crown and heaps of coins.
      place(group, [
        part(new THREE.CylinderGeometry(70, 62, 34, 32, 1, true), [0, 17, 0], [1, 1, 1], gold), part(new THREE.CylinderGeometry(65, 58, 34, 32, 1, true), [0, 17, 0], [1, 1, 1], old), ...list(9, i => part(cone, [Math.cos(i * 0.698) * 66, 54, Math.sin(i * 0.698) * 66], [17, 48, 9], gold, [0, -i * 0.698, 0])),
        ...list(9, i => part(gem, [Math.cos(i * 0.698) * 70, 17, Math.sin(i * 0.698) * 70], [8, 10, 8], i % 2 ? 0xff2f55 : 0x7ff0ff)),
      ], [-300, -8, -210], { turn: 0.5, material: metal, scale: 0.75 }).rotation.z = -0.42;
      [[70, -170, 1], [-90, -150, 0.7], [420, -180, 1.1], [-440, -160, 0.8]].forEach(([x, z, scale]) => place(group, list(16, i => part(tube, [Math.cos(i * 2.4) * (42 - i * 2.4), 2 + i * 1.7, Math.sin(i * 2.4) * (28 - i * 1.6)], [11, 3, 11], i % 3 ? gold : 0xffe07a, [Math.sin(i) * 0.3, 0, Math.cos(i * 1.7) * 0.3])), [x, -1, z], { material: metal, scale }));
      return still;
    },
    palace(group) {
      const gold = 0xffc52e;
      place(group, [
        block(220, 90, 70, [0, 45, 0], gold), ...[[-104, 130], [104, 130], [-46, 170], [46, 170]].flatMap(([x, height]) => [part(tube, [x, height / 2, 6], [20, height, 20], 0xffd65a), part(ball, [x, height + 16, 6], [26, 27, 26], 0xff8ab0), part(cone, [x, height + 54, 6], [5, 32, 5], gold)]),
        part(ball, [0, 128, 0], [50, 52, 44], 0xff8ab0), part(cone, [0, 194, 0], [7, 44, 7], gold), part(ball, [0, 30, 36], [20, 42, 4], 0x8a4a78),
      ], [-160, -2, -640], { material: materials.gold });
      const treasure = place(group, [part(gem, [0, 0, 0], [30, 40, 30], 0x9af4ff)], [-160, 292, -640], { material: gloss });
      place(group, [...list(12, i => part(ball, [Math.cos(i * 1.9) * (34 - i * 1.6), i * 1.9, Math.sin(i * 1.9) * (24 - i)], [13, 8, 13], i % 3 ? gold : 0xffe07a)), part(gem, [-12, 22, 14], [7, 9, 7], 0xff4d7a), part(gem, [16, 17, 14], [7, 9, 7], 0x5af0a0)], [20, 0, -170], { material: materials.gold });
      return ({ time, step, calm }) => { if (!calm) { treasure.rotation.y += step * 0.7; treasure.position.y = ground + 292 + Math.sin(time * 1.2) * 7; } };
    },
  };

  return {
    tree: kind => (TREES[kind] ? merge(THREE, TREES[kind]()) : null),
    treeLights: kind => (TREE_LIGHTS[kind] ? merge(THREE, TREE_LIGHTS[kind]()) : null),
    bloom: kind => (BLOOMS[kind] ? merge(THREE, BLOOMS[kind]()) : null),
    pebble: () => merge(THREE, [part(rock, [0, 0.2, 0], [0.6, 0.36, 0.5]), part(rock, [0.6, 0.12, 0.2], [0.3, 0.2, 0.3], 0xeeeeee)]),
    landmarks: LANDMARKS,
  };
}
