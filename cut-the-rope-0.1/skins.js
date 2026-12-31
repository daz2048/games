/* Cosmetic items. Outfit parts are simple shapes that both the 3D and 2D views draw.
 * Coordinates are relative to the bison's head centre: x right, y up, z towards the player.
 * The head has a radius of about 34. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RopeSkins = api;
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  // Part builders: ball, cone (tip up), box, rod (upright cylinder), ring (torus), disc (facing the player).
  const ball = (x, y, z, r, color, sx = 1, sy = 1, sz = 1) => ({ kind: 'ball', at: [x, y, z], r, color, scale: [sx, sy, sz] });
  const cone = (x, y, z, r, h, color, tilt = 0) => ({ kind: 'cone', at: [x, y, z], r, h, color, tilt });
  const box = (x, y, z, w, h, d, color, tilt = 0) => ({ kind: 'box', at: [x, y, z], size: [w, h, d], color, tilt });
  const rod = (x, y, z, r, h, color, tilt = 0) => ({ kind: 'rod', at: [x, y, z], r, h, color, tilt });
  const ring = (x, y, z, r, tube, color, flat = false) => ({ kind: 'ring', at: [x, y, z], r, tube, color, flat });
  const disc = (x, y, z, r, color) => ({ kind: 'disc', at: [x, y, z], r, color });

  const glasses = (frame, lens) => [
    ring(-13, 4, 33, 9, 2, frame), ring(13, 4, 33, 9, 2, frame), box(0, 5, 34, 8, 2.5, 2, frame),
    ...(lens ? [disc(-13, 4, 33, 8, lens), disc(13, 4, 33, 8, lens)] : []),
  ];
  const bow = (x, y, z, color) => [cone(x - 7, y, z, 6, 13, color, 90), cone(x + 7, y, z, 6, 13, color, -90), ball(x, y, z, 4, color)];
  const flower = (x, y, z, petal, heart) => [
    ...[0, 72, 144, 216, 288].map(a => ball(x + 7 * Math.cos(a * Math.PI / 180), y + 7 * Math.sin(a * Math.PI / 180), z, 5, petal)),
    ball(x, y, z + 3, 4, heart),
  ];
  const crown = (gold, gem) => [
    rod(0, 36, 6, 15, 8, gold), cone(-11, 45, 6, 5, 12, gold), cone(0, 48, 6, 5, 15, gold), cone(11, 45, 6, 5, 12, gold),
    ball(0, 37, 22, 3.5, gem),
  ];
  const scarf = (color, stripe) => [ring(0, -30, 2, 24, 6, color, true), box(16, -40, 24, 9, 22, 5, color, 12), box(17, -46, 27, 9, 4, 3, stripe, 12)];
  const cap = (color, brim) => [ball(0, 28, 4, 26, color, 1, 0.66, 1), box(0, 28, 31, 30, 6, 18, brim), ball(0, 46, 4, 4, brim)];
  const tophat = (color, band) => [rod(0, 35, 4, 23, 4, color), rod(0, 49, 4, 15, 28, color), rod(0, 40, 4, 16, 6, band)];
  const beanie = (color, pom) => [ball(0, 26, 2, 29, color, 1, 0.78, 1.05), ring(0, 29, 2, 27, 4.5, pom, true), ball(0, 51, 2, 9, pom)];

  const outfit = (id, en, pl, price, parts, more) => ({ id, name: { en, pl }, price, parts, ...more });

  const OUTFITS = [
    outfit('plain', 'Classic', 'Klasyk', 0, []),
    outfit('red-scarf', 'Red scarf', 'Czerwony szalik', 20, scarf('#d8403a', '#fff2d8')),
    outfit('bow', 'Pink bow', 'Różowa kokarda', 25, bow(16, 33, 14, '#ff6fa8')),
    outfit('daisy', 'Daisy', 'Stokrotka', 25, flower(-20, 30, 18, '#ffffff', '#ffcc33')),
    outfit('red-cap', 'Red cap', 'Czerwona czapka', 30, cap('#d8403a', '#a82c28')),
    outfit('beanie', 'Bobble hat', 'Czapka z pomponem', 35, beanie('#3a7bd8', '#ffffff')),
    outfit('round-glasses', 'Round glasses', 'Okrągłe okulary', 35, glasses('#2b2a33')),
    outfit('sunglasses', 'Sunglasses', 'Okulary słoneczne', 45, glasses('#111118', '#20263a')),
    outfit('flower-crown', 'Flower crown', 'Wianek', 60, [
      ...flower(-20, 29, 16, '#ff7a9a', '#ffe27a'), ...flower(0, 37, 20, '#7ab8ff', '#ffffff'), ...flower(20, 29, 16, '#ffd23d', '#b4541c'),
    ]),
    outfit('straw-hat', 'Straw hat', 'Słomkowy kapelusz', 60, [rod(0, 32, 2, 34, 4, '#e8c35a'), ball(0, 33, 2, 18, '#f0d078', 1, 0.8, 1), ring(0, 37, 2, 17, 2.5, '#c0392b', true)]),
    outfit('blue-scarf', 'Blue scarf', 'Niebieski szalik', 60, scarf('#2f6fd0', '#ffffff')),
    outfit('tie', 'Smart tie', 'Krawat', 60, [box(0, -36, 34, 9, 7, 5, '#2b4c8c'), box(0, -49, 36, 11, 20, 3, '#3763b4')]),
    outfit('headphones', 'Headphones', 'Słuchawki', 80, [ring(0, 8, -2, 37, 3.5, '#22242c'), ball(-37, 3, 0, 10, '#e8453c', 0.7, 1, 1), ball(37, 3, 0, 10, '#e8453c', 0.7, 1, 1)]),
    outfit('party', 'Party hat', 'Czapeczka urodzinowa', 80, [cone(0, 50, 4, 14, 32, '#7a4fd0'), ball(0, 67, 4, 5, '#ffd23d'), ring(0, 37, 4, 13, 2.5, '#ffd23d', true)]),
    outfit('chef', 'Chef', 'Kucharz', 90, [rod(0, 38, 2, 17, 14, '#ffffff'), ball(-11, 49, 2, 12, '#ffffff'), ball(11, 49, 2, 12, '#ffffff'), ball(0, 54, 2, 13, '#ffffff')]),
    outfit('nose', 'Clown nose', 'Nos klauna', 90, [ball(0, -5, 40, 8, '#e8362c')]),
    outfit('top-hat', 'Top hat', 'Cylinder', 100, tophat('#20222c', '#a82c38')),
    outfit('mustache', 'Grand moustache', 'Sumiaste wąsy', 110, [cone(-13, -12, 38, 5, 22, '#2a1a10', -100), cone(13, -12, 38, 5, 22, '#2a1a10', 100)]),
    outfit('pirate', 'Pirate', 'Pirat', 140, [ball(0, 30, 0, 22, '#1c1c24', 1.15, 0.6, 1), disc(0, 33, 23, 6, '#f4f0e0'), disc(13, 4, 34, 9, '#111118'), box(0, 14, 31, 62, 2.5, 2, '#111118', -16)]),
    outfit('viking', 'Viking', 'Wiking', 150, [ball(0, 24, 0, 24, '#9aa4b4', 1, 0.7, 1), ring(0, 24, 0, 23, 3, '#6c5636', true), cone(-27, 40, 0, 7, 24, '#f4ead0', -38), cone(27, 40, 0, 7, 24, '#f4ead0', 38)]),
    outfit('winter', 'Winter set', 'Zimowy komplet', 170, [...beanie('#2f9e6a', '#f4f4f4'), ...scarf('#2f9e6a', '#f4f4f4')]),
    outfit('wizard', 'Wizard', 'Czarodziej', 190, [rod(0, 34, 2, 30, 3, '#2c2c78'), cone(0, 58, 2, 17, 46, '#35358c'), ball(-4, 50, 17, 3, '#ffe27a'), ball(6, 62, 10, 2.5, '#ffe27a')]),
    outfit('ladybird', 'Ladybird', 'Biedronka', 200, [ball(0, 42, 8, 11, '#d8303a', 1.2, 0.8, 1), ball(0, 40, 18, 5, '#161616'), ball(-5, 47, 16, 2.5, '#161616'), ball(6, 46, 16, 2.5, '#161616')]),
    outfit('astronaut', 'Astronaut', 'Astronauta', 230, [ring(0, -30, 0, 27, 7, '#e8ecf4', true), ring(0, 4, 0, 41, 3, '#c8d4ec'), rod(30, 40, 0, 1.5, 22, '#c8d4ec', -30), ball(36, 50, 0, 5, '#ff5a4a')]),
    outfit('king', 'Forest king', 'Król puszczy', 250, crown('#ffcf3a', '#e8453c')),
    outfit('queen', 'Forest queen', 'Królowa puszczy', 250, [...crown('#e8ecf4', '#4fb4ff'), ...bow(0, -34, 32, '#8a5ad8')]),
    outfit('detective', 'Detective', 'Detektyw', 280, [ball(0, 28, 2, 23, '#8a6a44', 1.1, 0.65, 1), box(0, 27, 28, 24, 4, 16, '#6e5234'), ring(19, -8, 40, 11, 2.5, '#caa24a'), rod(27, -22, 40, 2.5, 18, '#6e4a2a', 30)]),
    outfit('knight', 'Knight', 'Rycerz', 320, [ball(0, 24, -2, 28, '#b8c2d4', 1, 0.75, 1), box(0, 20, 27, 40, 6, 4, '#8c98ac'), cone(0, 54, -2, 6, 24, '#d8403a', 0)]),
    outfit('rainbow', 'Rainbow', 'Tęcza', 380, ['#e8453c', '#ff9a2e', '#ffd23d', '#4caf50', '#3a7bd8'].map((color, i) => ring(0, 12, -14 - i, 56 - i * 4.2, 2.3, color))),
    outfit('golden', 'Golden fur', 'Złote futro', 500, crown('#fff0a0', '#ffffff'), { fur: ['#e6a81c', '#ffd44a'] }),
  ];

  // Hats sit on the head itself, so the forelock is tucked away under them.
  const HATS = ['red-cap', 'beanie', 'straw-hat', 'party', 'chef', 'top-hat', 'pirate', 'viking', 'winter', 'wizard', 'king', 'queen', 'detective', 'knight', 'golden'];
  OUTFITS.forEach(item => { item.hat = HATS.includes(item.id); });

  const wrapper = (id, en, pl, price, colors, pattern) => ({ id, name: { en, pl }, price, colors, pattern });
  const WRAPPERS = [
    wrapper('honey', 'Honey drop', 'Kropla miodu', 0, ['#f5a623', '#ffdf7a'], 'swirl'),
    wrapper('raspberry', 'Raspberry', 'Malina', 30, ['#d8305a', '#ff8aa8'], 'dots'),
    wrapper('blueberry', 'Blueberry', 'Jagoda', 30, ['#3a4fb0', '#8ea0ff'], 'swirl'),
    wrapper('mint', 'Mint', 'Miętówka', 50, ['#f4fff8', '#1f9e6a'], 'stripes'),
    wrapper('cherry', 'Cherry', 'Wiśnia', 50, ['#b4101c', '#ff6a5c'], 'solid'),
    wrapper('lemon', 'Lemon', 'Cytryna', 70, ['#ffe23a', '#ffffff'], 'stripes'),
    wrapper('choco', 'Chocolate', 'Czekolada', 90, ['#6a3a1c', '#f0c89a'], 'swirl'),
    wrapper('candy-cane', 'Candy cane', 'Lizak świąteczny', 110, ['#ffffff', '#d8303a'], 'swirl'),
    wrapper('plum', 'Plum fudge', 'Śliwka', 130, ['#5a2a6e', '#c890e0'], 'dots'),
    wrapper('star', 'Star candy', 'Gwiazdkowy cukierek', 180, ['#2a3a8c', '#ffd23d'], 'star'),
    wrapper('bubblegum', 'Bubblegum', 'Guma balonowa', 220, ['#ff7ac8', '#7ae0ff'], 'stripes'),
    wrapper('gold', 'Golden sweet', 'Złoty cukierek', 400, ['#e6a81c', '#fff3a8'], 'star'),
  ];

  const trail = (id, en, pl, price, colors, spark) => ({ id, name: { en, pl }, price, colors, spark });
  const TRAILS = [
    trail('light', 'White flash', 'Biały błysk', 0, ['#ffffff', '#cfe8ff'], 'dot'),
    trail('leaf', 'Leaves', 'Listki', 30, ['#8adf4a', '#3f9e3a'], 'leaf'),
    trail('fire', 'Fire', 'Ogień', 60, ['#ffd23d', '#ff5a1c'], 'dot'),
    trail('ice', 'Frost', 'Mróz', 60, ['#e8fbff', '#5ac8ff'], 'star'),
    trail('berry', 'Berry juice', 'Sok jagodowy', 80, ['#ff6fa8', '#8a3ad8'], 'dot'),
    trail('petals', 'Petals', 'Płatki', 100, ['#ffd0e4', '#ff7ab0'], 'leaf'),
    trail('hearts', 'Hearts', 'Serduszka', 130, ['#ff5a6e', '#ffb0bc'], 'heart'),
    trail('stars', 'Star dust', 'Gwiezdny pył', 160, ['#fff3a8', '#ffb000'], 'star'),
    trail('rainbow-trail', 'Rainbow', 'Tęcza', 250, ['#ff5a4a', '#ffd23d', '#4caf50', '#3a9bff', '#a45ad8'], 'star'),
    trail('gold-trail', 'Gold', 'Złoto', 400, ['#fff6b0', '#e6a81c'], 'heart'),
  ];

  return { OUTFITS, WRAPPERS, TRAILS };
});
