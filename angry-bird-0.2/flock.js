(function (root) {
  'use strict';

  // Birds sold in the shop. Costume parts use the format from skins.js; `crest` hides under hats.
  const pair = (shape, [x, y, z], size, color, [rx, ry, rz] = [0, 0, 0]) => [
    [shape, [x, y, z], size, color, [rx, ry, rz]], [shape, [x, y, -z], size, color, [-rx, -ry, rz]],
  ];
  const FORWARD = -Math.PI / 2;

  const FLOCK = [
    {
      id: 'stork', name: 'White Stork', price: 380, power: 'Drops an exploding egg', radius: 17, density: 0.004, color: 0xf6f7fb,
      look: { body: 0xf6f7fb, belly: 0xffffff, wing: 0x22242e, stripe: 0x4a4e60, shape: [1, 0.96, 0.94], eye: [0.15, 0x14141c], wingSpan: 1.25 },
      parts: [
        ['cone', [1.5, -0.06, 0], [0.14, 1.25, 0.14], 0xe8402f, [0, 0, FORWARD - 0.1]], ...pair('ball', [0.74, 0.17, 0.37], [0.17, 0.2, 0.24], 0x2a2c38),
        ...pair('tube', [-1.45, -0.42, 0.2], [0.05, 1, 0.05], 0xe8402f, [0, 0, 1.35]),
      ],
      crest: [],
    },
    {
      id: 'woodpecker', name: 'Woodpecker', price: 400, power: 'Drills through blocks', radius: 15, density: 0.005, color: 0x2b2d38,
      look: { body: 0x2b2d38, belly: 0xfff0e0, wing: 0x1c1d26, stripe: 0xffffff, shape: [1, 0.97, 0.94], eye: [0.17, 0xf4f0e0], wingSpan: 1 },
      parts: [['cone', [1.4, 0, 0], [0.15, 0.95, 0.15], 0xc9ccd4, [0, 0, FORWARD]], ...pair('ball', [0.52, -0.08, 0.74], [0.3, 0.2, 0.18], 0xffffff)],
      crest: [['dome', [-0.05, 0.52, 0], [0.74, 0.58, 0.66], 0xe0242f], ['cone', [-0.55, 0.98, 0], [0.24, 0.62, 0.2], 0xe0242f, [0, 0, 0.95]]],
    },
    {
      id: 'bullfinch', name: 'Bullfinch', price: 400, power: 'Puffs up to double size', radius: 15, density: 0.004, color: 0x7f8da6,
      look: { body: 0x7f8da6, belly: 0xf0705a, wing: 0x4a5468, stripe: 0xffffff, shape: [1, 1, 1], eye: [0.15, 0x0e0e14], wingSpan: 0.95 },
      parts: [['cone', [1.08, 0.02, 0], [0.23, 0.36, 0.25], 0x1c1d26, [0, 0, FORWARD]]],
      crest: [['dome', [0.08, 0.42, 0], [0.92, 0.64, 0.9], 0x1c1d26]],
    },
    {
      id: 'raven', name: 'Raven', price: 420, power: 'Blasts everything ahead with wind', radius: 17, density: 0.004, color: 0x343a5c,
      look: { body: 0x343a5c, belly: 0x4a5282, wing: 0x1c1f30, stripe: 0x7a84c8, shape: [1.06, 0.93, 0.93], eye: [0.17, 0xe8ecff], wingSpan: 1.35 },
      parts: [['cone', [1.3, -0.04, 0], [0.21, 0.75, 0.2], 0x14161f, [0, 0, FORWARD - 0.12]], ...pair('ball', [0.9, 0.17, 0.4], [0.08, 0.1, 0.1], 0x0c0c12)],
      crest: [-0.1, -0.42, -0.72].map((x, i) => ['cone', [x, 1.02 - i * 0.14, 0], [0.16, 0.42, 0.12], 0x1c1f30, [0, 0, 0.7 + i * 0.3]]),
    },
    {
      id: 'falcon', name: 'Falcon', price: 450, power: 'Dives at the nearest boar', radius: 15, density: 0.0045, color: 0x5f7390,
      look: { body: 0x5f7390, belly: 0xf4e8d2, wing: 0x3d4c66, stripe: 0xc9d3e0, shape: [1.1, 0.9, 0.9], eye: [0.18, 0x14141c], wingSpan: 1.55 },
      parts: [
        ['cone', [1.16, 0, 0], [0.19, 0.42, 0.2], 0xffc02e, [0, 0, FORWARD - 0.3]], ...pair('ball', [0.74, -0.16, 0.5], [0.13, 0.28, 0.1], 0x2c3850),
        ...pair('ball', [0.78, 0.17, 0.38], [0.12, 0.23, 0.23], 0xffc02e),
      ],
      crest: [['dome', [0, 0.46, 0], [0.94, 0.48, 0.84], 0x3d4c66]],
    },
    {
      id: 'firebird', name: 'Firebird', price: 500, power: 'Makes the biggest explosion', radius: 18, density: 0.0045, color: 0xff6a1f,
      look: { body: 0xff6a1f, belly: 0xffd34d, wing: 0xe8301f, stripe: 0xffe27a, shape: [1.02, 0.96, 0.95], eye: [0.18, 0x2a0c08], wingSpan: 1.45 },
      parts: [
        ['cone', [1.16, 0, 0], [0.19, 0.44, 0.2], 0xffe27a, [0, 0, FORWARD - 0.15]],
        ...[-0.35, 0, 0.35].flatMap((tilt, i) => [
          ['ball', [-1.5, 0.2 - tilt * 1.4, (i - 1) * 0.1], [0.72, 0.13, 0.1], [0xffb02e, 0xff4a1f, 0xffb02e][i], [0, 0, tilt]],
          ['gem', [-2.12, 0.2 - tilt * 2.1, (i - 1) * 0.1], [0.16, 0.2, 0.1], 0xfff0a0],
        ]),
      ],
      crest: [-0.35, 0, 0.35, 0.7].map((angle, i) => ['cone', [-Math.sin(angle) * 1.22, Math.cos(angle) * 1.22, 0], [0.15, 0.6 - i * 0.06, 0.11], i % 2 ? 0xffd34d : 0xff3b1f, [0, 0, angle]]),
    },
  ];

  const EGG = { name: 'Egg', radius: 10, density: 0.004, color: 0xfff4dc };

  const api = { FLOCK, EGG };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AngryFlock = api;
}(typeof globalThis === 'object' ? globalThis : this));
