(function (root) {
  'use strict';

  // Costume parts: [shape, position, size, colour, rotation]. The bird has radius 1 and faces +x.
  const pair = (shape, [x, y, z], size, color, [rx, ry, rz] = [0, 0, 0]) => [
    [shape, [x, y, z], size, color, [rx, ry, rz]], [shape, [x, y, -z], size, color, [-rx, -ry, rz]],
  ];
  const around = (count, build) => Array.from({ length: count }, (_, i) => build((i / count) * Math.PI * 2, i));
  const crest = (list, build) => list.map((angle, i) => build(-Math.sin(angle), Math.cos(angle), angle, i));
  const RAINBOW = [0xff4d5e, 0xff9a3c, 0xffe04a, 0x54d66b, 0x3fb8ff, 0x7a6bff, 0xd65cff];

  const COSTUMES = {
    pirate: [
      ['dome', [0, 0.5, 0], [0.9, 0.62, 0.9], 0x1b1b24], ['ball', [0, 0.62, 0], [1.14, 0.1, 1.14], 0x2a2a36],
      ['ball', [0.8, 0.9, 0], [0.1, 0.17, 0.17], 0xffffff], ['ball', [0.9, 0.2, 0.37], [0.1, 0.22, 0.22], 0x111116],
      ['ring', [0, 0.36, 0], [0.97, 0.45, 0.97], 0x111116],
    ],
    wizard: [
      ['ball', [0, 0.72, 0], [1.12, 0.08, 1.12], 0x3b2a8c], ['cone', [-0.1, 1.45, 0], [0.62, 1.5, 0.62], 0x5a40c4, [0, 0, 0.12]],
      ['ring', [0, 0.84, 0], [0.62, 0.7, 0.62], 0xffd34d], ['gem', [0.4, 1.16, 0.26], [0.1, 0.13, 0.1], 0xffe45c],
      ['gem', [0.12, 1.5, 0.36], [0.1, 0.13, 0.1], 0xffe45c], ['gem', [0.34, 1.3, -0.24], [0.09, 0.12, 0.09], 0xffe45c],
    ],
    viking: [
      ['dome', [0, 0.36, 0], [0.98, 0.76, 0.98], 0x9aa4b2], ['ring', [0, 0.4, 0], [0.96, 0.9, 0.96], 0xc9922e],
      ...pair('cone', [0, 1.05, 0.98], [0.17, 0.75, 0.17], 0xfff1d0, [0.6, 0, 0]), ...pair('tube', [0, 0.78, 0.82], [0.2, 0.14, 0.2], 0xc9922e, [0.9, 0, 0]),
    ],
    chef: [
      ['tube', [0, 0.92, 0], [0.66, 0.42, 0.66], 0xf4f4f8], ['ball', [0, 1.34, 0], [0.7, 0.42, 0.7], 0xffffff],
      ...around(6, a => ['ball', [Math.cos(a) * 0.5, 1.3, Math.sin(a) * 0.5], [0.38, 0.32, 0.38], 0xffffff]),
    ],
    cowboy: [
      ['ball', [0, 0.7, 0], [1.4, 0.09, 1.02], 0x8a5a2e], ...pair('ball', [0, 0.82, 0.92], [0.85, 0.09, 0.22], 0x9c6836, [-0.7, 0, 0]),
      ['dome', [0, 0.7, 0], [0.66, 0.78, 0.6], 0x8a5a2e], ['ring', [0, 0.82, 0], [0.64, 0.8, 0.6], 0x3a2414],
      ['gem', [0.7, 0.84, 0], [0.06, 0.12, 0.12], 0xffd34d],
    ],
    astronaut: [
      ['ball', [-0.3, 0.2, 0], [0.98, 1.03, 1.06], 0xf4f6fa], ['ring', [0, -0.5, 0], [0.92, 1.3, 0.92], 0x5b8def],
      ['box', [-1.2, -0.1, 0], [0.42, 0.85, 0.85], 0xc9d0dc], ['tube', [-0.25, 1.4, 0.3], [0.035, 0.45, 0.035], 0x8a94a6],
      ['ball', [-0.25, 1.66, 0.3], [0.1, 0.1, 0.1], 0xff4d5e],
    ],
    ninja: [
      ['ball', [-0.2, 0.26, 0], [1, 0.95, 0.99], 0x1c1f2b], ['ring', [0, 0.52, 0], [0.9, 1.3, 0.9], 0xe0344a],
      ...pair('box', [-1.25, 0.46, 0.1], [0.62, 0.06, 0.16], 0xe0344a, [0, 0.2, 0.35]),
      ['box', [-0.95, 0.75, 0.2], [0.08, 1.5, 0.12], 0xc9d3e0, [0, 0, 0.6]], ['box', [-0.62, 0.28, 0.2], [0.3, 0.1, 0.24], 0xc9922e, [0, 0, 0.6]],
    ],
    unicorn: [
      ['cone', [0.52, 1.28, 0], [0.14, 0.95, 0.14], 0xfff0b0, [0, 0, -0.4]], ...pair('cone', [0.08, 1.08, 0.42], [0.14, 0.4, 0.1], 0xffffff, [0.3, 0, 0]),
      ...crest([0, 0.4, 0.8, 1.2, 1.6], (x, y, angle, i) => ['ball', [x * 0.98, y * 0.98, 0], [0.28, 0.25, 0.22], [0xff9ad5, 0xc79bff, 0x8fc6ff, 0x92efcf, 0xffe28a][i]]),
    ],
    dino: [
      ['ball', [-0.2, 0.2, 0], [1, 0.98, 0.98], 0x5fb04a],
      ...crest([-0.25, 0.15, 0.55, 0.95, 1.35, 1.75], (x, y, angle, i) => ['cone', [x * 1.2 - 0.12, y * 1.2 + 0.12, 0], [0.19, 0.46 - i * 0.03, 0.12], 0xff9a3c, [0, 0, angle]]),
    ],
    bunny: [
      ['ring', [0, 0.72, 0], [0.7, 0.6, 0.7], 0xffffff], ...pair('ball', [-0.05, 1.46, 0.3], [0.15, 0.62, 0.21], 0xffffff, [0.15, 0, 0.1]),
      ...pair('ball', [0.06, 1.46, 0.31], [0.07, 0.48, 0.12], 0xffa6c4, [0.15, 0, 0.1]), ['ball', [-1.08, -0.3, 0], [0.26, 0.26, 0.26], 0xffffff],
    ],
    cat: [
      ['ring', [0, 0.72, 0], [0.7, 0.4, 0.7], 0x34343f], ...pair('cone', [0, 1.06, 0.48], [0.24, 0.52, 0.17], 0x34343f, [0.3, 0, 0]),
      ...pair('cone', [0.1, 1.03, 0.48], [0.14, 0.36, 0.11], 0xffa6c4, [0.3, 0, 0]),
      ...crest([1.9, 1.65, 1.4], (x, y, angle, i) => ['ball', [x * (1.2 + i * 0.14), y * 1.1, 0], [0.13, 0.22, 0.13], 0x34343f, [0, 0, angle - 0.8]]),
    ],
    frog: [
      ['ball', [-0.2, 0.28, 0], [0.98, 0.95, 0.98], 0x63c24a], ...pair('ball', [0.2, 1.12, 0.42], [0.28, 0.28, 0.28], 0x63c24a),
      ...pair('ball', [0.38, 1.18, 0.45], [0.17, 0.19, 0.19], 0xffffff), ...pair('ball', [0.52, 1.2, 0.46], [0.06, 0.1, 0.1], 0x15151c),
    ],
    shark: [
      ['ball', [-0.2, 0.26, 0], [1, 0.96, 0.98], 0x6f8fae], ['cone', [-0.25, 1.4, 0], [0.42, 0.85, 0.09], 0x5b7996, [0, 0, 0.35]],
      ['cone', [-1.4, 0.35, 0], [0.32, 0.75, 0.08], 0x5b7996, [0, 0, 0.7]],
      ...pair('cone', [0.7, 0.68, 0.14], [0.08, 0.22, 0.08], 0xffffff, [0, 0, Math.PI]), ...pair('cone', [0.62, 0.62, 0.42], [0.08, 0.22, 0.08], 0xffffff, [0, 0, Math.PI]),
    ],
    bee: [
      ...pair('tube', [0.32, 1.2, 0.28], [0.035, 0.6, 0.035], 0x22222a, [0.3, 0, -0.3]), ...pair('ball', [0.42, 1.5, 0.37], [0.12, 0.12, 0.12], 0xffd34d),
      ['ring', [-0.3, 0, 0], [0.97, 1.2, 0.97], 0x22222a, [0, 0, Math.PI / 2]], ['ring', [0.05, 0, 0], [0.99, 1.2, 0.99], 0xffd34d, [0, 0, Math.PI / 2]],
      ...pair('ball', [-0.55, 1.02, 0.5], [0.55, 0.05, 0.3], 0xcdf1ff, [0.7, 0, -0.4]),
    ],
    dragon: [
      ...pair('cone', [-0.1, 1.12, 0.45], [0.14, 0.7, 0.14], 0xffd34d, [0.3, 0, 0.6]),
      ...crest([0, 0.4, 0.8, 1.2, 1.6], (x, y, angle) => ['cone', [x * 1.14, y * 1.14, 0], [0.15, 0.36, 0.1], 0xd8322f, [0, 0, angle]]),
      ...pair('cone', [-0.65, 0.85, 1.05], [0.5, 0.95, 0.05], 0xb5322a, [0.6, 0, 0.6]), ...pair('cone', [-0.72, 0.75, 1.0], [0.3, 0.7, 0.07], 0xffa05a, [0.6, 0, 0.6]),
    ],
    santa: [
      ['ring', [0, 0.64, 0], [0.76, 1.7, 0.76], 0xffffff], ['cone', [-0.12, 1.28, 0], [0.74, 1.2, 0.74], 0xd8242f, [0, 0, 0.2]],
      ['ball', [-0.26, 1.9, 0], [0.2, 0.2, 0.2], 0xffffff],
    ],
    reindeer: [
      ...pair('tube', [0, 1.26, 0.42], [0.07, 0.85, 0.07], 0x8a5a34, [0.35, 0, 0]), ...pair('tube', [0.15, 1.4, 0.48], [0.055, 0.45, 0.055], 0x8a5a34, [0.3, 0, -0.9]),
      ...pair('tube', [-0.15, 1.58, 0.55], [0.055, 0.42, 0.055], 0x8a5a34, [0.3, 0, 0.8]), ['ball', [1.16, 0.12, 0], [0.18, 0.18, 0.18], 0xff2f3f],
      ['ring', [0, -0.5, 0], [0.9, 1.6, 0.9], 0xd8242f],
    ],
    pumpkin: [
      ...around(8, (a, i) => ['ball', [Math.cos(a) * 0.44, 0.8, Math.sin(a) * 0.44], [0.46, 0.5, 0.46], i % 2 ? 0xf08320 : 0xe0681a]),
      ['tube', [0, 1.36, 0], [0.1, 0.36, 0.1], 0x5f8a34, [0, 0, 0.25]], ['ball', [0.3, 1.32, 0.1], [0.3, 0.05, 0.17], 0x6fae3e, [0, 0, 0.2]],
    ],
    watermelon: [
      ['dome', [0, 0.42, 0], [0.97, 0.78, 0.97], 0x3f9e45], ['ring', [0, 0.42, 0], [0.94, 0.7, 0.94], 0xf2ffe0],
      ...[0, 0.79, 1.57, 2.36].map(turn => ['ring', [0, 0.42, 0], [0.74, 0.55, 0.92], 0x1f6a30, [0, turn, Math.PI / 2]]),
    ],
    flowers: [
      ['ring', [0, 0.68, 0], [0.76, 0.8, 0.76], 0x5aa53f],
      ...around(9, (a, i) => [
        ['ball', [Math.cos(a) * 0.8, 0.74, Math.sin(a) * 0.8], [0.22, 0.2, 0.22], [0xff7fa8, 0xffffff, 0xb98cff][i % 3]],
        ['ball', [Math.cos(a) * 0.96, 0.8, Math.sin(a) * 0.96], [0.09, 0.09, 0.09], 0xffd34d],
      ]).flat(),
    ],
    mushroom: [
      ['ball', [0, 0.62, 0], [1.1, 0.1, 1.1], 0xfff0d8], ['dome', [0, 0.62, 0], [1.16, 0.78, 1.16], 0xd8322f], ['ball', [0.05, 1.38, 0], [0.24, 0.07, 0.24], 0xffffff],
      ...around(6, a => ['ball', [Math.cos(a) * 0.88, 1.08, Math.sin(a) * 0.88], [0.17, 0.15, 0.17], 0xffffff]),
    ],
    headphones: [
      ...Array.from({ length: 13 }, (_, i) => (i - 6) * 0.2).map(a => ['ball', [0, Math.cos(a) * 1.1, Math.sin(a) * 1.1], [0.13, 0.12, 0.13], 0x22222c]),
      ...pair('tube', [0, 0.3, 1.02], [0.36, 0.26, 0.36], 0x23c4d8, [Math.PI / 2, 0, 0]), ...pair('tube', [0, 0.3, 1.16], [0.22, 0.08, 0.22], 0xffffff, [Math.PI / 2, 0, 0]),
    ],
    hero: [
      ...pair('ball', [0.72, 0.2, 0.38], [0.2, 0.32, 0.38], 0x7a3bd1), ['ring', [0, 0.2, 0], [0.95, 0.9, 0.95], 0x7a3bd1],
      ['box', [-1.2, -0.1, 0], [0.09, 1.7, 1.5], 0x18b57a, [0, 0, -0.35]], ['ring', [0, -0.52, 0], [0.86, 0.8, 0.86], 0x18b57a],
      ['gem', [0.86, -0.5, 0], [0.12, 0.2, 0.2], 0xffe04a],
    ],
    graduate: [
      ['tube', [0, 0.82, 0], [0.64, 0.4, 0.64], 0x23263a], ['box', [0, 1.06, 0], [1.6, 0.09, 1.6], 0x2f3350, [0, 0.6, 0]],
      ['ball', [0, 1.13, 0], [0.09, 0.06, 0.09], 0xffd34d], ['tube', [0.62, 0.86, 0.66], [0.035, 0.46, 0.035], 0xffd34d], ['ball', [0.62, 0.6, 0.66], [0.09, 0.14, 0.09], 0xffd34d],
    ],
    builder: [
      ['ball', [0.2, 0.52, 0], [1.14, 0.08, 1], 0xf2b41f], ['dome', [0, 0.46, 0], [0.96, 0.76, 0.96], 0xffcc33], ['ball', [0, 0.5, 0], [0.8, 0.8, 0.14], 0xf2b41f],
      ['tube', [0.94, 0.86, 0], [0.17, 0.16, 0.17], 0x4a4f5c, [0, 0, Math.PI / 2]], ['ball', [1.03, 0.86, 0], [0.05, 0.13, 0.13], 0xfffbe0],
    ],
    firefighter: [
      ['ball', [-0.25, 0.5, 0], [1.3, 0.08, 1.04], 0xb81f28], ['dome', [0, 0.46, 0], [0.94, 0.78, 0.94], 0xd8242f], ['ball', [-0.05, 0.56, 0], [0.86, 0.8, 0.12], 0xb81f28],
      ['gem', [0.92, 0.84, 0], [0.1, 0.32, 0.28], 0xffd34d],
    ],
    captain: [
      ['tube', [0, 0.78, 0], [0.76, 0.24, 0.76], 0x1f2f5a], ['ball', [0, 1, 0], [0.98, 0.2, 0.98], 0xffffff], ['ball', [0.62, 0.66, 0], [0.5, 0.06, 0.58], 0x14161f],
      ['gem', [0.82, 0.86, 0], [0.08, 0.17, 0.17], 0xffd34d],
    ],
    propeller: [
      ['dome', [0, 0.46, 0], [0.93, 0.7, 0.93], 0xe23b3b], ['ring', [0, 0.48, 0], [0.9, 0.8, 0.9], 0xffd34d],
      ...[0, 1.05, 2.1].map(turn => ['ring', [0, 0.46, 0], [0.66, 0.6, 0.88], 0x3fb8ff, [0, turn, Math.PI / 2]]),
      ['tube', [0, 1.28, 0], [0.05, 0.3, 0.05], 0x4a4f5c], ['box', [0, 1.44, 0], [1.5, 0.06, 0.24], 0xffd34d, [0, 0.5, 0.05]], ['ball', [0, 1.47, 0], [0.1, 0.1, 0.1], 0xe23b3b],
    ],
    mohawk: crest([-0.45, -0.15, 0.15, 0.45, 0.75, 1.05, 1.35], (x, y, angle, i) => ['ball', [x * 1.2, y * 1.2, 0], [0.17, 0.46, 0.1], RAINBOW[i], [0, 0, angle]]),
    crystal: [
      ['ring', [0, 0.72, 0], [0.7, 0.9, 0.7], 0xdfe8f5],
      ...around(8, (a, i) => ['gem', [Math.cos(a) * 0.7, 1.08 + (i % 2) * 0.12, Math.sin(a) * 0.7], [0.16, 0.36 + (i % 2) * 0.14, 0.16], [0x7fe9ff, 0xff7ad9, 0xb48cff, 0x8affc4][i % 4]]),
    ],
  };

  const costume = (id, name, price, trail, open = false) => ({ id, name, price, hat: id, trail, open, parts: COSTUMES[id] });

  // `open` costumes leave room for the bird's own crest or ears.
  const SKINS = [
    { id: 'classic', name: 'Classic', price: 0, hat: 'none', trail: 0xffffff },
    { id: 'cap', name: 'Blue Cap', price: 15, hat: 'cap', trail: 0x6bb3ff },
    { id: 'headband', name: 'Headband', price: 20, hat: 'headband', trail: 0xff7a7a },
    costume('bunny', 'Bunny Ears', 25, 0xffc4d8),
    { id: 'party', name: 'Party Hat', price: 30, hat: 'party', trail: 0xff7ad9 },
    costume('cat', 'Black Cat', 30, 0x9a9ab0),
    costume('flowers', 'Flower Crown', 35, 0xff9ac0, true),
    { id: 'shades', name: 'Cool Shades', price: 40, hat: 'shades', trail: 0x9be37a },
    costume('chef', 'Chef', 40, 0xfff4e0),
    costume('builder', 'Builder', 45, 0xffcc33),
    costume('frog', 'Froggy', 50, 0x7fe066),
    costume('pumpkin', 'Pumpkin', 50, 0xff9a3c),
    costume('watermelon', 'Watermelon', 55, 0xff6b7d),
    { id: 'tophat', name: 'Top Hat', price: 60, hat: 'tophat', trail: 0xc9c9c9 },
    costume('headphones', 'DJ', 60, 0x4fe0f0, true),
    costume('mushroom', 'Mushroom', 65, 0xff6b5e),
    costume('propeller', 'Propeller', 70, 0xffe04a),
    costume('cowboy', 'Cowboy', 75, 0xd9a066),
    { id: 'halo', name: 'Halo', price: 80, hat: 'halo', trail: 0xfff2a0 },
    costume('graduate', 'Graduate', 80, 0xffe08a),
    costume('bee', 'Busy Bee', 85, 0xffd34d, true),
    costume('captain', 'Captain', 90, 0x8fc6ff),
    costume('firefighter', 'Firefighter', 95, 0xff5a3c),
    costume('reindeer', 'Reindeer', 100, 0xff4d5e),
    costume('santa', 'Santa Hat', 100, 0xffffff),
    costume('pirate', 'Pirate', 110, 0xb0b0c0),
    { id: 'crown', name: 'Crown', price: 120, hat: 'crown', trail: 0xffd34d },
    costume('viking', 'Viking', 130, 0xc9d3e0),
    costume('shark', 'Shark', 140, 0x6fc3ff),
    costume('dino', 'Dino', 150, 0x7fe066),
    costume('ninja', 'Ninja', 160, 0xe0344a),
    costume('mohawk', 'Rainbow Mohawk', 175, 0xd65cff),
    costume('hero', 'Super Bird', 190, 0x35e0a0, true),
    costume('wizard', 'Wizard', 210, 0xa58cff),
    costume('astronaut', 'Astronaut', 240, 0x9fd0ff),
    costume('unicorn', 'Unicorn', 270, 0xffb0e0),
    costume('dragon', 'Dragon', 320, 0xff6a2a),
    costume('crystal', 'Crystal Crown', 400, 0x9ff0ff),
  ];

  const api = { SKINS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AngrySkins = api;
}(typeof globalThis === 'object' ? globalThis : this));
