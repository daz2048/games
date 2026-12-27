(function (root) {
  'use strict';

  // Special boars and the bosses of levels 25, 75, 125 ... 975. Costume parts use the format from skins.js,
  // around a boar of radius 1 that faces +z. `coat` is [fur, belly].
  const pair = (shape, [x, y, z], size, color, [rx, ry, rz] = [0, 0, 0]) => [
    [shape, [x, y, z], size, color, [rx, ry, rz]], [shape, [-x, y, z], size, color, [rx, -ry, -rz]],
  ];
  const around = (count, build) => Array.from({ length: count }, (_, i) => build((i / count) * Math.PI * 2, i));
  const arc = (angles, reach, build) => angles.map((angle, i) => build(Math.sin(angle) * reach, Math.cos(angle) * reach, angle, i));
  const RAINBOW = [0xff4d5e, 0xff9a3c, 0xffe04a, 0x54d66b, 0x3fb8ff, 0x7a6bff, 0xd65cff];

  // `from` is the first level where each kind appears.
  const BOAR_TYPES = {
    soldier: { name: 'Soldier Boar', from: 11, about: 'its helmet makes it twice as tough', hp: 55, coat: [0x8a6a44, 0xc0a070], parts: [
      ['dome', [0, 0.36, 0], [1.05, 0.8, 1.05], 0x5f7f45], ['ring', [0, 0.38, 0], [1.06, 1.2, 1.06], 0x44602f], ['gem', [0, 0.84, 0.84], [0.17, 0.19, 0.06], 0xffd34d],
    ] },
    golden: { name: 'Golden Boar', from: 16, about: 'defeat it and win the level for extra coins', coins: 20, solid: 'gold', coat: [0xffc02e, 0xffe48a], parts: [
      ['tube', [0, 0.92, 0], [0.5, 0.2, 0.5], 0xffd34d], ...around(6, (a, i) => ['gem', [Math.cos(a) * 0.5, 1.1, Math.sin(a) * 0.5], [0.11, 0.2, 0.11], [0xff2f55, 0x7ff0ff, 0x22c46f][i % 3]]),
    ] },
    bubble: { name: 'Bubble Boar', from: 21, about: 'its bubble soaks up the first hit', shield: true, coat: [0x5aa8d8, 0xc4ecff], parts: [
      ['dome', [0, 0.5, 0], [0.88, 0.6, 0.88], 0xff7ab8], ['ring', [0, 0.52, 0], [0.88, 1.4, 0.88], 0xffffff], ['ball', [0, 1.12, 0], [0.17, 0.17, 0.17], 0xffffff],
    ] },
    bomber: { name: 'Bomb Boar', from: 26, about: 'it explodes when it is defeated', bomb: true, coat: [0x3c3f4e, 0x6a6f84], parts: [
      ['tube', [0, 1.04, 0], [0.26, 0.22, 0.26], 0x8a909e], ['tube', [0.08, 1.32, 0], [0.05, 0.42, 0.05], 0xd8b07a, [0, 0, -0.4]], ['gem', [0.2, 1.58, 0], [0.19, 0.25, 0.19], 0xffb02e],
      ['ring', [0, 0.66, 0], [0.78, 1.6, 0.78], 0xe8344a],
    ] },
    ice: { name: 'Ice Boar', from: 31, about: 'it is slippery and slides away', friction: 0.004, coat: [0x8fd0f4, 0xf0fbff], parts: [
      ...arc([-0.9, -0.45, 0, 0.45, 0.9], 1.04, (x, y, angle, i) => ['gem', [x, y + 0.06, 0], [0.14, i % 2 ? 0.34 : 0.46, 0.14], i % 2 ? 0xffffff : 0xb4f0ff, [0, 0.4, -angle]]),
    ] },
    balloon: { name: 'Balloon Boar', from: 36, about: 'its balloons let it float down safely', floats: true, coat: [0xe89a6a, 0xffe0c0], parts: [
      ['ring', [0, -0.42, 0], [0.98, 1.6, 0.98], 0x3fb8ff],
    ], balloons: [
      ...[[-0.52, 1.95, 0xff4d5e], [0.5, 2.0, 0x3fb8ff], [0, 2.4, 0xffd34d]].flatMap(([x, y, color]) => [
        ['tube', [x * 0.5, y - 0.95, -0.9], [0.022, 1.1, 0.022], 0xffffff, [0, 0, -x * 0.55]], ['ball', [x, y, -0.95], [0.44, 0.52, 0.44], color],
      ]),
    ] },
    bouncy: { name: 'Bouncy Boar', from: 41, about: 'it bounces like a rubber ball', restitution: 0.9, coat: [0xff7fb4, 0xffd0e4], parts: [
      ['ring', [0, -0.44, 0], [0.98, 2, 0.98], 0xffe04a], ['ring', [0, 0.72, 0], [0.74, 1.8, 0.74], 0x54d6c8], ['ball', [0, 1.02, 0], [0.2, 0.2, 0.2], 0xffe04a],
    ] },
    doctor: { name: 'Doctor Boar', from: 46, about: 'it heals the other boars, so aim for it first', heals: true, coat: [0xd8b8a0, 0xffffff], parts: [
      ['box', [0, 1.02, 0.18], [1, 0.46, 0.4], 0xffffff, [-0.25, 0, 0]], ['box', [0, 1.05, 0.4], [0.34, 0.11, 0.08], 0xe8243f, [-0.25, 0, 0]], ['box', [0, 1.05, 0.4], [0.11, 0.34, 0.08], 0xe8243f, [-0.25, 0, 0]],
      ['ring', [0, -0.46, 0], [0.98, 0.7, 0.98], 0x4a5468], ['tube', [0, -0.66, 0.92], [0.14, 0.08, 0.14], 0xc4ccd8, [1.2, 0, 0]],
    ] },
  };

  const MID_BOSSES = {
    chef: { name: 'Chef Hog', radius: 38, hp: 120, finish: 'toy', coat: [0xe0a07a, 0xffe0c8], parts: [
      ['tube', [0, 0.92, 0], [0.7, 0.4, 0.7], 0xf4f4f8], ['ball', [0, 1.34, 0], [0.76, 0.42, 0.76], 0xffffff], ...around(7, a => ['ball', [Math.cos(a) * 0.56, 1.32, Math.sin(a) * 0.56], [0.38, 0.32, 0.38], 0xffffff]),
      ['ring', [0, -0.5, 0], [0.94, 2, 0.94], 0xe8344a], ...pair('ball', [0.2, -0.04, 1.42], [0.24, 0.07, 0.07], 0x3a2418, [0, 0, -0.35]),
    ] },
    cowboy: { name: 'Sheriff Snort', radius: 40, hp: 150, finish: 'toy', coat: [0xc08a5a, 0xf0d0a0], parts: [
      ['ball', [0, 0.68, 0], [1.45, 0.1, 1.15], 0x8a5a2e], ...pair('ball', [1.2, 0.84, 0], [0.24, 0.1, 0.85], 0x9c6836, [0, 0, 0.7]), ['dome', [0, 0.68, 0], [0.76, 0.84, 0.72], 0x8a5a2e], ['ring', [0, 0.8, 0], [0.76, 1.1, 0.72], 0x3a2414],
      ['gem', [0, 0.9, 0.74], [0.17, 0.17, 0.06], 0xffd34d], ['ring', [0, -0.5, 0], [0.95, 2, 0.95], 0xd8322f], ['cone', [0, -0.78, 0.86], [0.34, 0.5, 0.12], 0xd8322f, [Math.PI - 0.3, 0, 0]],
    ] },
    bee: { name: 'Queen Buzz', radius: 40, hp: 165, finish: 'toy', coat: [0xffc62e, 0xfff0a8], parts: [
      ['ring', [0, -0.36, 0], [0.99, 2, 0.99], 0x22222a], ['ring', [0, 0.72, 0], [0.75, 2, 0.75], 0x22222a], ...pair('tube', [0.3, 1.2, 0.2], [0.04, 0.6, 0.04], 0x22222a, [0, 0, -0.35]), ...pair('ball', [0.42, 1.52, 0.2], [0.14, 0.14, 0.14], 0xff8a3c),
      ...pair('ball', [1.25, 0.55, -0.35], [0.7, 0.4, 0.06], 0xd8f4ff, [0, 0, 0.5]), ...around(5, a => ['cone', [Math.cos(a) * 0.3, 1.1, Math.sin(a) * 0.3], [0.1, 0.34, 0.1], 0xff8a3c]),
    ] },
    frog: { name: 'Baron Croak', radius: 40, hp: 170, finish: 'toy', coat: [0x5fc04a, 0xe4f8a0], parts: [
      ...pair('ball', [0.5, 0.98, 0.3], [0.32, 0.32, 0.32], 0x5fc04a), ...pair('ball', [0.5, 1.03, 0.52], [0.22, 0.23, 0.16], 0xffffff), ...pair('ball', [0.5, 1.03, 0.67], [0.09, 0.14, 0.05], 0x15151c),
      ['ball', [0, 0.9, -0.1], [0.55, 0.12, 0.5], 0x3f9a3a], ['ball', [0, 1.12, -0.1], [0.24, 0.17, 0.24], 0xff9ac0], ...pair('ball', [0.95, -0.72, 0.3], [0.34, 0.14, 0.4], 0x3f9a3a),
    ] },
    pumpkin: { name: 'Jack o Boar', radius: 41, hp: 175, finish: 'toy', coat: [0xf08320, 0xffc070], parts: [
      ...around(10, (a, i) => ['ball', [Math.cos(a) * 0.52, 0.74, Math.sin(a) * 0.52], [0.42, 0.42, 0.42], i % 2 ? 0xf08320 : 0xd86014]), ['tube', [0, 1.3, 0], [0.13, 0.4, 0.13], 0x5f8a34, [0, 0, 0.25]],
      ...pair('ball', [0.42, 1.18, 0.1], [0.36, 0.06, 0.2], 0x6fae3e, [0, 0, -0.3]), ['ring', [0, -0.52, 0], [0.94, 2, 0.94], 0x4a2470],
    ] },
    mushroom: { name: 'Sir Toadstool', radius: 41, hp: 180, finish: 'toy', coat: [0xf0dcc0, 0xffffff], parts: [
      ['ball', [0, 0.6, 0], [1.24, 0.13, 1.24], 0xffeedd], ['dome', [0, 0.6, 0], [1.32, 0.86, 1.32], 0xe0283a], ['ball', [0, 1.44, 0], [0.26, 0.08, 0.26], 0xffffff],
      ...around(7, a => ['ball', [Math.cos(a) * 1.02, 1.08, Math.sin(a) * 1.02], [0.19, 0.18, 0.19], 0xffffff]),
    ] },
    crab: { name: 'Captain Pinch', radius: 41, hp: 185, finish: 'toy', coat: [0xe8503c, 0xffc0a0], parts: [
      ...pair('tube', [1.1, 0.1, 0.1], [0.11, 0.5, 0.11], 0xc83a2c, [0, 0, -0.9]), ...pair('ball', [1.42, 0.48, 0.12], [0.36, 0.3, 0.24], 0xe8503c), ...pair('cone', [1.3, 0.86, 0.12], [0.14, 0.44, 0.14], 0xff7a5a, [0, 0, 0.3]), ...pair('cone', [1.62, 0.82, 0.12], [0.12, 0.38, 0.12], 0xff7a5a, [0, 0, -0.35]),
      ...pair('tube', [0.36, 1.08, 0.3], [0.05, 0.36, 0.05], 0xc83a2c), ...pair('ball', [0.36, 1.32, 0.3], [0.15, 0.15, 0.15], 0xffffff), ...pair('ball', [0.36, 1.33, 0.42], [0.07, 0.08, 0.04], 0x15151c),
      ...[-0.1, -0.4, -0.66].flatMap(y => pair('cone', [1.1, y - 0.2, -0.2], [0.09, 0.5, 0.09], 0xc83a2c, [0, 0, -2.1])),
    ] },
    shark: { name: 'Jaws the Boar', radius: 42, hp: 190, finish: 'toy', coat: [0x6f93b4, 0xf0f6fc], parts: [
      ['cone', [0, 1.28, -0.1], [0.12, 0.95, 0.46], 0x4f7494, [-0.2, 0, 0]], ...pair('cone', [1.22, -0.12, -0.05], [0.42, 0.75, 0.1], 0x4f7494, [0, 0, -1.9]),
      ...[-0.42, -0.14, 0.14, 0.42].map(x => ['cone', [x, -0.62, 0.88], [0.12, 0.28, 0.08], 0xffffff]), ...[-0.28, 0, 0.28].map(x => ['cone', [x, 0.7, 0.76], [0.1, 0.22, 0.08], 0xffffff, [Math.PI, 0, 0]]),
    ] },
    cactus: { name: 'Prickles', radius: 42, hp: 190, finish: 'matte', coat: [0x58a04a, 0xb8e08a], parts: [
      ...pair('tube', [1.12, 0.12, 0], [0.18, 0.42, 0.18], 0x4a9040, [0, 0, 1.57]), ...pair('tube', [1.28, 0.46, 0], [0.18, 0.6, 0.18], 0x4a9040), ...pair('ball', [1.28, 0.76, 0], [0.18, 0.18, 0.18], 0x4a9040),
      ...around(9, (a, i) => ['cone', [Math.cos(a) * 0.72, 0.84 + (i % 2) * 0.1, Math.sin(a) * 0.72], [0.05, 0.36, 0.05], 0xfff8dc, [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]]),
      ...around(6, a => ['ball', [Math.cos(a) * 0.24, 1.06, Math.sin(a) * 0.24], [0.18, 0.13, 0.18], 0xff6fb0]), ['ball', [0, 1.14, 0], [0.14, 0.12, 0.14], 0xffe04a],
    ] },
    vampire: { name: 'Count Boarcula', radius: 42, hp: 195, finish: 'toy', coat: [0xb4a8c8, 0xf0e8fa], parts: [
      ['dome', [0, 0.52, -0.05], [0.92, 0.62, 0.92], 0x16141f], ['cone', [0, 0.66, 0.74], [0.24, 0.4, 0.12], 0x16141f, [Math.PI - 0.4, 0, 0]], ...pair('cone', [0.92, 0.15, -0.35], [0.4, 1.3, 0.1], 0xb0122e, [0, 0, -0.35]),
      ['box', [0, -0.15, -0.98], [2.3, 1.9, 0.1], 0x16141f, [0.1, 0, 0]], ['gem', [0, -0.68, 0.98], [0.17, 0.2, 0.08], 0xff2f4a], ['ring', [0, -0.5, 0], [0.94, 1, 0.94], 0xffd34d],
    ] },
    mummy: { name: 'Boar of the Nile', radius: 42, hp: 200, finish: 'matte', coat: [0xd8cca8, 0xf4ecd4], parts: [
      ...[[0.92, 0.42, 0.12], [0.74, 0.7, -0.1], [0.56, 0.86, 0.14], [-0.4, 0.94, -0.1], [-0.6, 0.82, 0.12]].map(([y, reach, lean]) => ['ring', [0, y, 0], [reach, 2.2, reach], 0xfff6dc, [0, 0, lean]]),
      ...pair('box', [1.04, 0.2, 0.1], [0.08, 0.7, 0.22], 0xfff6dc, [0, 0, 0.3]), ['gem', [0, 0.8, 0.72], [0.14, 0.14, 0.07], 0x22c4b0], ['box', [-0.86, -0.72, 0.4], [0.6, 0.13, 0.05], 0xfff6dc, [0, 0.4, -0.5]],
    ] },
    santa: { name: 'Hog Nicholas', radius: 43, hp: 205, finish: 'toy', coat: [0xe8b090, 0xfff0e4], parts: [
      ['ring', [0, 0.62, 0], [0.86, 2.6, 0.86], 0xffffff], ['cone', [0.12, 1.24, 0], [0.82, 1.2, 0.82], 0xd8242f, [0, 0, -0.2]], ['ball', [0.28, 1.86, 0], [0.22, 0.22, 0.22], 0xffffff],
      ...[-0.44, -0.15, 0.15, 0.44].map((x, i) => ['ball', [x, -0.66 - (i % 3 ? 0.12 : 0), 0.8], [0.26, 0.3, 0.2], 0xffffff]), ...pair('ball', [0.3, -0.42, 1.08], [0.26, 0.11, 0.1], 0xffffff, [0, 0, 0.3]),
    ] },
    samurai: { name: 'Shogun Tusk', radius: 43, hp: 210, finish: 'toy', coat: [0xa87a5a, 0xe8c8a0], parts: [
      ['dome', [0, 0.38, 0], [1.05, 0.8, 1.05], 0x2a2c44], ['ring', [0, 0.4, 0], [1.14, 1.8, 1.14], 0xc4202e], ...pair('cone', [0.46, 1.16, 0.55], [0.12, 1, 0.08], 0xffc42e, [0, 0, -0.55]), ['ball', [0, 0.86, 0.82], [0.2, 0.2, 0.08], 0xffc42e],
      ...pair('box', [1.1, 0.06, 0], [0.14, 0.62, 0.9], 0xc4202e, [0, 0, 0.35]), ...pair('box', [1.16, 0.06, 0], [0.12, 0.1, 0.94], 0xffc42e, [0, 0, 0.35]), ['box', [0, -0.74, 0.84], [0.8, 0.4, 0.12], 0x2a2c44, [0.5, 0, 0]],
    ] },
    kraken: { name: 'The Kraken', radius: 43, hp: 215, finish: 'toy', coat: [0x8a5ac8, 0xe0c0ff], parts: [
      ['ball', [0, 0.92, -0.05], [0.74, 0.62, 0.74], 0x9a6ad8], ...[[0.34, 1.32, 0.3], [-0.3, 1.36, 0.24], [0, 1.18, 0.6]].map(at => ['ball', at, [0.11, 0.11, 0.11], 0xff9ae8]),
      ...[-0.35, -0.6].flatMap((y, row) => pair('ball', [1.05 + row * 0.1, y, 0.25], [0.4, 0.17, 0.17], 0x9a6ad8, [0, 0, 0.5])), ...pair('ball', [1.46, -0.06, 0.25], [0.15, 0.3, 0.15], 0x9a6ad8, [0, 0, -0.3]), ...pair('ball', [1.5, -0.42, 0.25], [0.14, 0.28, 0.14], 0xb48aec, [0, 0, -0.5]),
    ] },
    spider: { name: 'Webby the Boar', radius: 43, hp: 215, finish: 'toy', coat: [0x4a4458, 0x8a80a0], parts: [
      ...[0.55, 0.25, -0.05, -0.35].flatMap((y, i) => [...pair('tube', [1.16, y + 0.2, -0.1], [0.055, 0.66, 0.055], 0x2a2634, [0, 0, -1.0 - i * 0.1]), ...pair('tube', [1.56, y + 0.1, -0.1], [0.045, 0.66, 0.045], 0x2a2634, [0, 0, 0.45])]),
      ...[[0.16, 0.74], [-0.16, 0.74], [0.34, 0.92], [-0.34, 0.92], [0.1, 0.98], [-0.1, 0.98]].map(([x, y]) => ['ball', [x, y, 0.62 - (y - 0.74) * 0.9], [0.1, 0.1, 0.08], 0xff3b4a]),
    ] },
    astronaut: { name: 'Major Oink', radius: 43, hp: 220, finish: 'toy', coat: [0xe0a890, 0xffe4d4], parts: [
      ['dome', [0, 0.4, -0.06], [1.1, 0.86, 1.08], 0xf4f6fa], ['ring', [0, 0.42, -0.02], [1.09, 1.6, 1.08], 0xff8a3c], ['ring', [0, -0.46, 0], [1.02, 3, 1.02], 0xf4f6fa], ...pair('tube', [1.1, 0.34, 0], [0.2, 0.2, 0.2], 0x5b8def, [0, 0, 1.57]),
      ['tube', [-0.5, 1.34, 0], [0.04, 0.5, 0.04], 0x8a94a6], ['ball', [-0.5, 1.62, 0], [0.12, 0.12, 0.12], 0xff4d5e], ['box', [0, 0.92, 0.72], [0.44, 0.22, 0.08], 0x2f62d8, [-0.6, 0, 0]],
    ] },
    disco: { name: 'Disco Hog', radius: 44, hp: 225, finish: 'jewel', coat: [0xd85ab8, 0xffc0ec], parts: [
      ...around(11, (a, i) => ['ball', [Math.cos(a) * 0.68, 0.88, Math.sin(a) * 0.6 - 0.1], [0.34, 0.36, 0.34], RAINBOW[i % 7]]), ['ball', [0, 1.14, -0.1], [0.62, 0.42, 0.56], 0xb45cff],
      ...pair('gem', [0.38, 0.3, 1.04], [0.27, 0.25, 0.06], 0xffd34d), ['ring', [0, -0.46, 0], [0.98, 1.4, 0.98], 0xffd34d], ['ball', [0, -0.74, 0.94], [0.2, 0.2, 0.08], 0xffe48a],
    ] },
    rex: { name: 'Boarosaurus Rex', radius: 44, hp: 230, finish: 'toy', coat: [0x4f9a4a, 0xe8e8a0], parts: [
      ...[0.62, 0.3, -0.02, -0.34].map((z, i) => ['cone', [0, 1.18 - z * z * 0.5, z], [0.13, 0.62 - i * 0.05, 0.24], i % 2 ? 0xffb02e : 0xff7a2a, [z * 0.6, 0, 0]]), ...pair('cone', [0.62, 1.02, 0], [0.13, 0.5, 0.2], 0xff7a2a, [0, 0, -0.55]), ...pair('cone', [0.98, 0.62, 0], [0.12, 0.46, 0.18], 0xffb02e, [0, 0, -1.05]),
      ...[-0.36, -0.12, 0.12, 0.36].map(x => ['cone', [x, -0.54, 0.94], [0.08, 0.24, 0.07], 0xffffff]), ...pair('ball', [0.78, -0.42, 0.66], [0.13, 0.26, 0.13], 0x3f8440, [0.7, 0, 0.3]),
    ] },
    unicorn: { name: 'Glitterhoof', radius: 44, hp: 235, finish: 'toy', coat: [0xf4e8ff, 0xffffff], parts: [
      ['cone', [0, 1.3, 0.5], [0.17, 1.1, 0.17], 0xffd87a, [0.35, 0, 0]], ...[0.95, 1.12, 1.3].map((y, i) => ['ring', [0, y, 0.38 + i * 0.07], [0.14 - i * 0.03, 0.8, 0.14 - i * 0.03], 0xff9ad5, [0.35, 0, 0]]),
      ...arc([-1.25, -0.9, -0.55, -0.2, 0.2, 0.55, 0.9, 1.25], 1.04, (x, y, angle, i) => ['ball', [x, y, -0.2], [0.27, 0.27, 0.27], RAINBOW[i % 7]]), ...pair('gem', [0.74, -0.22, 0.82], [0.12, 0.12, 0.05], 0xff7ab8),
    ] },
    demon: { name: 'Infernal Boar', radius: 45, hp: 245, finish: 'toy', coat: [0xb8202c, 0x5a1018], parts: [
      ...pair('cone', [0.62, 1.12, 0.1], [0.23, 0.6, 0.23], 0x1c1018, [0, 0, -0.5]), ...pair('cone', [0.92, 1.5, 0.1], [0.13, 0.6, 0.13], 0x1c1018, [0, 0, 0.15]), ...pair('cone', [1.4, 0.44, -0.3], [0.62, 1.2, 0.06], 0x3a0c14, [0, 0, -0.85]), ...pair('cone', [1.36, 0.4, -0.24], [0.36, 0.86, 0.08], 0xff5a1f, [0, 0, -0.85]),
      ...arc([-0.36, 0, 0.36], 1.06, (x, y, angle, i) => ['cone', [x, y + 0.14, 0], [0.15, i === 1 ? 0.66 : 0.46, 0.15], i === 1 ? 0xffd34d : 0xff7a1f, [0, 0, -angle]]), ['gem', [0, 0.74, 0.76], [0.13, 0.18, 0.07], 0xffd34d],
    ] },
  };

  const api = { BOAR_TYPES, MID_BOSSES };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AngryBoars = api;
}(typeof globalThis === 'object' ? globalThis : this));
