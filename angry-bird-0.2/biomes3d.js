// Palettes for the 5th to 24th setting. Shapes named by `tree` and `landmark` live in scenery3d.js.
const biome = (id, options) => ({
  id, exposure: 1, environment: 0.5, clouds: 0xffffff, tree: 'round', bloom: 'flower', tuft: 'grass',
  rim: [0xbfe4ff, 1.1], ...options, sun: { at: [-330, 560, 520], power: 3, disc: null, ...options.sun },
});

export const BIOMES = [
  biome('darkforest', {
    sky: [0x03100d, 0x0c2a22, 0x2b5a45], fog: [0x1b4034, 900, 3300], exposure: 1.1,
    sun: { color: 0xc4f0d4, power: 2.5, at: [-260, 560, 540], disc: [-500, 620, 0xb8ffd8, 330] }, rim: [0x54ffb0, 1.9], hemisphere: [0x8fd8b4, 0x14261c, 1.15],
    grass: [0x1f4a34, 0x173a2a, 0x357050], hills: [0x173c2e, 0x123026, 0x1c4638], tree: 'gnarled', leaves: [0x1d5a3c, 0x16452f, 0x2a6a48], treeSize: [100, 70],
    bloom: 'glowshroom', flowers: [0x6affd8, 0x8ab4ff, 0xc08aff], clouds: null, drift: { kind: 'firefly', color: 0x9dff6a }, landmark: 'eyes', stars: true,
  }),
  biome('snow', {
    sky: [0x4a93d8, 0xa6d3f2, 0xf2faff], fog: [0xe2f1fb, 1300, 4600], exposure: 0.86,
    sun: { color: 0xfff4e4, power: 2.6, disc: [-700, 640, 0xfff4d8, 480] }, hemisphere: [0xd8ecff, 0x9ab4cc, 0.9],
    grass: [0xe8f3fb, 0xcfe2f0, 0xffffff], hills: [0xdcebf6, 0xc4dbec, 0xb0cce4], tree: 'snowpine', leaves: [0xffffff, 0xe6f2f6], dryGrass: 0xb4c49a, tuft: 'pebble', flowers: null,
    drift: { kind: 'snow', color: 0xffffff }, landmark: 'snowman',
  }),
  biome('beach', {
    sky: [0x1e8fe0, 0x74cdf5, 0xe6faff], fog: [0xcdf0fa, 1800, 6000], exposure: 0.92,
    sun: { color: 0xfff2d0, disc: [-800, 760, 0xfff0b0, 560] }, hemisphere: [0xcdf0ff, 0xc9a86a, 1],
    grass: [0xf0d794, 0xe0c27a, 0xfae8b4], hills: [0xecd392, 0x4aa36a, 0x5aa88a], heights: [22, 0, 260], sea: 0x1fa9c9, tree: 'palm', leaves: [0xffffff, 0xe8f6d8], treeSize: [120, 50],
    dryGrass: 0xb4b45a, tuft: 'pebble', bloom: 'shell', flowers: [0xffffff, 0xffb8a0, 0xffd9ea], drift: { kind: 'seed', color: 0xffffff }, landmark: 'lighthouse',
  }),
  biome('desert', {
    sky: [0x2f86d0, 0x9fd0e6, 0xffe9bd], fog: [0xf6ddae, 1400, 5000], exposure: 0.92,
    sun: { color: 0xffe6b8, power: 3.2, disc: [-600, 800, 0xffefb8, 640] }, rim: [0xffd9a0, 1], hemisphere: [0xfff0d0, 0xb88a4a, 1],
    grass: [0xe2b566, 0xd0a052, 0xf0ca80], hills: [0xdca858, 0xcf9450, 0xc08a5c], tree: 'cactus', leaves: [0x4f9a4a, 0x63ac52, 0x3f8646], treeSize: [58, 40], treeCount: 40,
    dryGrass: 0xb8a850, tuft: 'pebble', flowers: null, clouds: null, drift: { kind: 'seed', color: 0xffe2a8 }, landmark: 'pyramids',
  }),
  biome('candy', {
    sky: [0x8a7bff, 0xffa8dc, 0xfff0d8], fog: [0xffd6ea, 1300, 4600], exposure: 0.92,
    sun: { color: 0xfff0e4, power: 2.8, disc: [-760, 640, 0xfff2b0, 480] }, rim: [0xffb0e8, 1.4], hemisphere: [0xffe4f6, 0xc88ab0, 1],
    grass: [0x9fe8c0, 0x84d8b0, 0xc8f7d8], hills: [0xffb3d4, 0xd9b0ff, 0xaed0ff], tree: 'lollipop', leaves: [0xff6fa8, 0x6fc8ff, 0xffd257, 0xa884ff], treeSize: [80, 44],
    flowers: [0xff7fb4, 0xffffff, 0x7fd8ff], clouds: 0xffe2f2, drift: { kind: 'seed', color: 0xffffff }, landmark: 'candyhouse',
  }),
  biome('haunted', {
    sky: [0x140a2a, 0x3c1f5e, 0x7a4a86], fog: [0x4e3268, 1000, 3800], exposure: 1.1,
    sun: { color: 0xd8c4ff, power: 2.7, disc: [560, 640, 0xffe0a0, 520] }, rim: [0x9dff6a, 1.7], hemisphere: [0xb89aff, 0x2a2438, 1.2],
    grass: [0x4a5648, 0x3a463e, 0x66705a], hills: [0x40405a, 0x36305a, 0x46366e], tree: 'dead', leaves: [0x6a5a6a, 0x54465a, 0x7a6a72], treeSize: [90, 60], treeCount: 60,
    bloom: 'glowshroom', flowers: [0x9dff6a, 0xc98aff], clouds: 0x6a5088, drift: { kind: 'firefly', color: 0xb6ff8a }, landmark: 'graves', stars: true,
  }),
  biome('jungle', {
    sky: [0x3fa0b8, 0x9adcc4, 0xeaffd0], fog: [0xbfe8b8, 1100, 3900], exposure: 0.98,
    sun: { color: 0xfff6c8, disc: [-700, 760, 0xfdffc0, 560] }, rim: [0xc8ff9a, 1.2], hemisphere: [0xdcffd0, 0x2f5a2a, 1],
    grass: [0x3f9a3a, 0x2f7f34, 0x6fc04a], hills: [0x2f8a3e, 0x3c9450, 0x5aa878], tree: 'palm', leaves: [0xffffff, 0xd8f0c0, 0xc4e8b8], treeSize: [120, 80], treeCount: 120,
    flowers: [0xff5a4a, 0xffb52e, 0xff6fd0], drift: { kind: 'leaf', color: 0x7fc84a, colors: [0x7fc84a, 0xb8e05a, 0x4fa040] }, landmark: 'temple',
  }),
  biome('volcano', {
    sky: [0x1c0a10, 0x5a1a1c, 0xe0582a], fog: [0x7a3428, 1300, 4600], exposure: 1.05,
    sun: { color: 0xffeadc, power: 3.3, at: [-420, 500, 540] }, rim: [0xff7a34, 2.2], hemisphere: [0xffe0d0, 0x3a3038, 1.3],
    grass: [0x4a4248, 0x3a343c, 0x625a60], hills: [0x4a3438, 0x3c2a34, 0x4a2c38], tree: 'boulder', leaves: [0x5c4a4e, 0x4a3a40, 0x6e5654], treeSize: [34, 40], treeCount: 50,
    tuft: 'pebble', bloom: 'crystal', flowers: [0xff7a2a, 0xffb03a], clouds: 0x5a3a3e, drift: { kind: 'ember', color: 0xff9a3c, colors: [0xff9a3c, 0xff5a24, 0xffd06a] }, landmark: 'volcano',
  }),
  biome('underwater', {
    sky: [0x9af0ff, 0x1f9ac8, 0x0c5a96], fog: [0x1878ac, 700, 3000], exposure: 1.02,
    sun: { color: 0xc8f6ff, power: 2.8, at: [-160, 640, 460] }, rim: [0x6af0ff, 1.6], hemisphere: [0xa4ecff, 0x2a6a80, 1.2],
    grass: [0xc8c08a, 0xa8a878, 0xe0d8a0], hills: [0x4a9a9a, 0x2c7f9c, 0x1f6c9a], tree: 'coral', leaves: [0xff6f7f, 0xffa04a, 0xc06aff, 0xff8fd0, 0x4fd0a0], treeSize: [70, 60],
    tuft: 'grass', bloom: 'shell', flowers: [0xffffff, 0xffc0a8], clouds: null, drift: { kind: 'bubble', color: 0xd8fbff }, landmark: 'shipwreck',
  }),
  biome('blossom', {
    sky: [0x6fb0f0, 0xf6c4dc, 0xfff2ea], fog: [0xfbdce6, 1300, 4600], exposure: 0.95,
    sun: { color: 0xfff0e0, disc: [-720, 660, 0xfff0d0, 520] }, rim: [0xffc0dc, 1.2], hemisphere: [0xffeaf4, 0x6a9a50, 1],
    grass: [0x86c25a, 0x6cae4c, 0xb0dc7a], hills: [0x8cc46a, 0x9ab8a0, 0xb0a8cc], leaves: [0xffa8cc, 0xff8fbe, 0xffc8de, 0xffffff],
    flowers: [0xffffff, 0xffb0d0], drift: { kind: 'leaf', color: 0xffb0d0, colors: [0xffb0d0, 0xffd4e4, 0xff94c0] }, landmark: 'pagoda',
  }),
  biome('cave', {
    sky: [0x0e0824, 0x241250, 0x4a2c86], fog: [0x331e66, 900, 3300], exposure: 1.1,
    sun: { color: 0xdcd0ff, power: 2.6 }, rim: [0x6ae8ff, 2.3], hemisphere: [0xb8a0ff, 0x281c48, 1.25],
    grass: [0x4a3c74, 0x3a2e60, 0x64549a], hills: [0x3c2e6a, 0x30245c, 0x3c2c78], tree: 'crystal', leaves: [0x6ae8ff, 0xc88aff, 0xff8ad8, 0x8affc8], treeSize: [60, 70],
    tuft: 'pebble', bloom: 'crystal', flowers: [0x7ff0ff, 0xe0a0ff], clouds: null, drift: { kind: 'firefly', color: 0x9af0ff }, landmark: 'stalactites',
  }),
  biome('savanna', {
    sky: [0x4a90c8, 0xf8cf8a, 0xffe8b0], fog: [0xf8d898, 1300, 4800], exposure: 0.94,
    sun: { color: 0xffdf9e, power: 3.2, at: [-440, 420, 500], disc: [420, 420, 0xffd070, 700] }, rim: [0xffc070, 1.4], hemisphere: [0xfff0cc, 0x8a6a30, 1],
    grass: [0xd8b04a, 0xc0963c, 0xecca68], hills: [0xcfa24a, 0xc0904c, 0xb08a60], tree: 'acacia', leaves: [0x7f9a3a, 0x6a8a34, 0x96a844], treeSize: [90, 50], treeCount: 44,
    flowers: [0xfff0b0, 0xff9a4a], clouds: 0xfff4dc, drift: { kind: 'seed', color: 0xfff0b8 }, landmark: 'giraffes',
  }),
  biome('moon', {
    sky: [0x02030a, 0x070a1c, 0x141a38], fog: [0x1a2040, 1800, 5600], exposure: 1,
    sun: { color: 0xffffff, power: 3.4 }, rim: [0x7fb0ff, 1.9], hemisphere: [0xb0c0e8, 0x3a3e50, 0.95],
    grass: [0x9a9eac, 0x82869a, 0xb8bcc8], hills: [0x8a8ea0, 0x74788e, 0x5c6280], tree: 'boulder', leaves: [0x9a9eb0, 0x7c8096, 0xb0b4c4], treeSize: [30, 44], treeCount: 40,
    tuft: 'pebble', bloom: 'crystal', flowers: [0x7fd8ff, 0xb48cff], clouds: null, drift: { kind: 'firefly', color: 0xffffff }, landmark: 'rocket', stars: true,
  }),
  biome('mushrooms', {
    sky: [0x2c6a9a, 0x8ac8b8, 0xf4f0c0], fog: [0xc4dcb8, 1100, 4100], exposure: 0.98,
    sun: { color: 0xfff0cc, disc: [-740, 660, 0xfff0b8, 500] }, rim: [0xffb0d0, 1.3], hemisphere: [0xe8ffe0, 0x4a6a3a, 1],
    grass: [0x5aa45a, 0x478e52, 0x86c86a], hills: [0x5a9e66, 0x5c8c80, 0x7088a0], tree: 'toadstool', leaves: [0xf0483c, 0xff9a3c, 0xb06ae0, 0x4aa8e0], treeSize: [84, 80],
    bloom: 'glowshroom', flowers: [0xffd87a, 0xffa0c8], drift: { kind: 'seed', color: 0xf8ffd0 }, landmark: 'shroomhouse',
  }),
  biome('swamp', {
    sky: [0x2c3a2c, 0x6a7f4e, 0xc4c47a], fog: [0x8f9c5c, 900, 3500], exposure: 1.04,
    sun: { color: 0xf4f0b0, power: 2.8, disc: [-640, 520, 0xf0f0a0, 400] }, rim: [0xb8ff7a, 1.5], hemisphere: [0xe0ecb0, 0x3a4a28, 1.1],
    grass: [0x5c7034, 0x4a5c2c, 0x7e9244], hills: [0x54682f, 0x4c6040, 0x64784e], heights: [30, 200, 380], sea: 0x4a6a3a, tree: 'dead', leaves: [0x7a6a4a, 0x64583e, 0x8a7a54], treeSize: [90, 60],
    bloom: 'glowshroom', flowers: [0xe0ff7a, 0x9affb0], clouds: null, drift: { kind: 'firefly', color: 0xe8ff7a }, landmark: 'stilthut',
  }),
  biome('aurora', {
    sky: [0x040a24, 0x0c2a4e, 0x2a6a80], fog: [0x245a74, 1300, 4800], exposure: 1.05,
    sun: { color: 0xc8ecff, power: 2.7 }, rim: [0x5affc0, 2.2], hemisphere: [0xa8e0ff, 0x4a6a80, 1.15],
    grass: [0xa8cfe0, 0x8cb8d0, 0xcfeaf4], hills: [0x86b4cc, 0x5a8eb0, 0x3c6e98], tree: 'snowpine', leaves: [0xb8dcf0, 0x9cc8e0], dryGrass: 0x7fb0a4, tuft: 'pebble', bloom: 'crystal', flowers: [0x9af4ff, 0xb8ffd8],
    clouds: null, drift: { kind: 'snow', color: 0xe4f8ff }, landmark: 'aurora', stars: true,
  }),
  biome('city', {
    sky: [0x0a0828, 0x3a1a68, 0xd0489a], fog: [0x5a2a7c, 1100, 4200], exposure: 1.05,
    sun: { color: 0xe0d0ff, power: 2.8 }, rim: [0xff4ac0, 2.3], hemisphere: [0xc0a8ff, 0x2a2848, 1.2],
    grass: [0x44406a, 0x383458, 0x585284], hills: [0x3a3464, 0x342c60, 0x40306e], heights: [40, 90, 200], tree: 'tower', leaves: [0x5a5490, 0x4a4680, 0x6a5a9c, 0x3e4a84], treeSize: [90, 60], treeCount: 80,
    tuft: 'pebble', bloom: 'crystal', flowers: [0x4af0ff, 0xff5ac8], clouds: 0x5a3f8c, drift: { kind: 'firefly', color: 0x7af4ff }, landmark: 'wheel', stars: true,
  }),
  biome('clouds', {
    sky: [0x3a8cf0, 0x9ad4ff, 0xffffff], fog: [0xe8f6ff, 1300, 4800], exposure: 0.86,
    sun: { color: 0xfff6e0, power: 2.7, disc: [-820, 760, 0xfff2b8, 560] }, rim: [0xffd0f0, 1.3], hemisphere: [0xe4f2ff, 0xb0c4e4, 0.95],
    grass: [0xf2f8ff, 0xdce9fa, 0xffffff], hills: [0xeef6ff, 0xd8e8fb, 0xc4daf6], tree: 'puff', leaves: [0xffffff, 0xffe4f4, 0xe0eeff], treeSize: [70, 60],
    tuft: 'pebble', flowers: [0xffb0d8, 0xffe07a, 0x9ad8ff], drift: { kind: 'seed', color: 0xffffff }, landmark: 'rainbow',
  }),
  biome('storm', {
    sky: [0x1e2a38, 0x4c6072, 0x93a8b0], fog: [0x7a9099, 1000, 3800], exposure: 1.05,
    sun: { color: 0xdcecf4, power: 2.5 }, rim: [0xa0d0e8, 1.5], hemisphere: [0xc8dce8, 0x3f4e3a, 1.15],
    grass: [0x4f7a48, 0x40683e, 0x6a9656], hills: [0x4c7450, 0x4a6a62, 0x5a7480], leaves: [0x3a6a44, 0x4a7a4c, 0x2f5a40], flowers: [0xdfe8f0, 0x8fb0e0],
    clouds: 0x5c6c7c, drift: { kind: 'rain', color: 0xc8e4f4 }, landmark: 'windmill',
  }),
  biome('golden', {
    sky: [0x5a3aa0, 0xf09a5a, 0xfff0a8], fog: [0xffdc94, 1300, 4700], exposure: 0.94,
    sun: { color: 0xffe8a8, power: 3.1, at: [-420, 460, 500], disc: [460, 520, 0xfff0a0, 760] }, rim: [0xffb0e0, 1.7], hemisphere: [0xfff4cc, 0x9a7430, 1],
    grass: [0xe8b83a, 0xd09c2a, 0xffd866], hills: [0xe0a834, 0xd08c3c, 0xb47a68], tree: 'gemtree', leaves: [0x7fe9ff, 0xff6f9a, 0x6ff0a8, 0xb48cff], treeSize: [84, 44],
    bloom: 'crystal', flowers: [0xffffff, 0x7fe9ff, 0xff8ab8], clouds: 0xfff0cc, drift: { kind: 'firefly', color: 0xfff0a0 }, landmark: 'palace',
  }),
  biome('goldwaste', {
    sky: [0x120804, 0x5a2c0a, 0xf0a030], fog: [0xb8741c, 1000, 3900], exposure: 1.02,
    sun: { color: 0xffdf9a, power: 3.2, at: [-420, 470, 520], disc: [420, 430, 0xffc040, 760] }, rim: [0xff6a2a, 2.2], hemisphere: [0xffe0a0, 0x4a2c10, 1.15],
    grass: [0xc8922a, 0x9a6a18, 0xf0c04a], hills: [0xb07c20, 0x8a5a1a, 0x6e4418], tree: 'dead', goldTrees: true, leaves: [0xffc040, 0xe09a20, 0xffdc80], treeSize: [90, 70], treeCount: 60,
    dryGrass: 0xd8a83a, tuft: 'pebble', bloom: 'crystal', flowers: [0xffe27a, 0xff5a6a, 0x9af4ff], clouds: 0x6a3c14, drift: { kind: 'ember', color: 0xffd24a, colors: [0xffd24a, 0xff9a2a, 0xfff0b0] }, landmark: 'goldruins',
  }),
];
