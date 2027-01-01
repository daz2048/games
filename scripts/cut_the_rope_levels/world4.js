'use strict';

// World 4, night village: spiders creeping down the ropes and pins that slide along rails.
const R = (x, y, more) => ({ x, y, ...more });
const cut = (frame, rope) => [frame, 'cut', rope];
const pop = frame => [frame, 'pop', 0];
const puff = (frame, bellows) => [frame, 'puff', bellows];
const pin = (frame, rope, t) => [frame, 'pin', rope, t];
const thorn = (x, y, length, angle = 0) => ({ x, y, length, angle });
const spider = (speed, delay = 0.5) => ({ spider: { speed, delay } });

module.exports = [
  // 76: first spider
  { candy: [480, 200], ropes: [R(480, 60, spider(45, 1))], plan: [cut(40, 0)], goal: { y: 440 }, tip: 'tipSpider', easy: true },
  // 77: swing before it arrives
  { candy: [345, 190], ropes: [R(460, 60, spider(55))], plan: [cut(36, 0)], goal: { y: 450 } },
  // 78: two hungry spiders
  { candy: [480, 220], ropes: [R(360, 70, spider(60)), R(600, 70, spider(60))], plan: [cut(10, 0), cut(54, 1)], goal: { y: 460 } },
  // 79: first sliding pin
  { candy: [220, 240], ropes: [{ rail: [220, 70, 720, 70], length: 170 }], plan: [pin(10, 0, 0.7), cut(120, 0)], goal: { y: 450 }, tip: 'tipPin' },
  // 80: slide past the thorns
  { candy: [760, 240], ropes: [{ rail: [760, 80, 260, 80], length: 160 }], thorns: [thorn(760, 440, 140)], plan: [pin(10, 0, 0.8), cut(130, 0)], goal: { y: 450 } },
  // 81: lower it down
  { candy: [330, 180], ropes: [{ rail: [330, 60, 330, 280], length: 120 }, R(500, 60, { length: 300 })], plan: [pin(10, 0, 1), cut(80, 0), cut(130, 1)], goal: { y: 460 } },
  // 82: spider on a sliding pin
  { candy: [200, 230], ropes: [{ rail: [200, 70, 700, 70], length: 160, spider: { speed: 40, delay: 1 } }], plan: [pin(5, 0, 0.75), cut(109, 0)], goal: { y: 450 } },
  // 83: ring with a tenant
  { candy: [280, 90], ropes: [R(280, 30)], autos: [{ on: 30, r: 70, dx: 65, spider: { speed: 40, delay: 0.3 } }], plan: [cut(4, 0), cut(90, 1)], goal: { y: 445 } },
  // 84: two rails
  { candy: [400, 260], ropes: [{ rail: [280, 90, 80, 90], length: 208 }, { rail: [520, 90, 820, 90], length: 208 }], plan: [pin(10, 1, 0.6), cut(20, 0), cut(96, 1)], goal: { y: 450 } },
  // 85: spider race
  { candy: [180, 200], ropes: [R(300, 60, { spider: { speed: 70, delay: 0.2 } }), R(560, 50, { length: 420, spider: { speed: 55, delay: 1.4 } })], plan: [cut(24, 0), cut(122, 1)], goal: { y: 390 } },
  // 86: sling shot
  { candy: [160, 200], ropes: [{ rail: [160, 80, 560, 80], length: 120 }], plan: [pin(16, 0, 1), cut(85, 0)], goal: { y: 305 }, stars: [0.23, 0.43, 0.63] },
  // 87: swing, then slide
  { candy: [360, 190], ropes: [{ rail: [480, 70, 760, 70], length: 170 }], plan: [pin(48, 0, 0.9), cut(110, 0)], goal: { y: 455 } },
  // 88: spiders overhead
  { candy: [480, 250], ropes: [R(300, 80, { spider: { speed: 75, delay: 0.5 } }), R(480, 50, { spider: { speed: 65, delay: 0.5 } }), R(660, 80, { spider: { speed: 75, delay: 0.5 } })], thorns: [{ x: 480, y: 470, length: 100, angle: 0 }], plan: [cut(10, 1), cut(14, 2), cut(48, 0)], goal: { y: 405 } },
  // 89: elevator
  { candy: [700, 400], ropes: [{ rail: [700, 290, 700, 50], length: 110 }], bellows: [{ on: 85, angle: 180, back: 90 }], plan: [pin(14, 0, 0.95), puff(80, 0), cut(131, 0)], goal: { y: 450 } },
  // 90: night bubbles
  { candy: [200, 200], ropes: [R(200, 80, spider(50, 0.4))], bubbles: [[200, 330]], bellows: [{ on: 90, angle: 0, back: 90 }], plan: [cut(20, 0), puff(90, 0), pop(160)], goal: { y: 450 } },
  // 91: rail over the thorns
  { candy: [130, 220], ropes: [{ rail: [130, 60, 830, 60], length: 160 }], thorns: [thorn(400, 420, 160), thorn(640, 420, 120)], plan: [pin(10, 0, 1), cut(170, 0)], goal: { y: 450 } },
  // 92: pass the parcel
  { candy: [150, 200], ropes: [R(150, 70, { spider: { speed: 45, delay: 0.5 } })], autos: [{ on: 61, r: 75, dx: 70, dy: 30 }], plan: [cut(36, 0), cut(135, 1)], goal: { y: 460 } },
  // 93: pull the other way
  { candy: [480, 240], ropes: [{ rail: [360, 90, 120, 90], length: 191 }, R(600, 90, { spider: { speed: 40, delay: 1 } })], plan: [pin(11, 0, 0.65), cut(79, 1), cut(153, 0)], goal: { y: 440 } },
  // 94: between the brambles
  { candy: [480, 140], ropes: [{ rail: [480, 40, 740, 40], length: 100 }], thorns: [{ x: 480, y: 360, length: 150, angle: 0 }, { x: 350, y: 300, length: 120, angle: 90 }], plan: [pin(16, 0, 1), cut(110, 0)], goal: { y: 435 } },
  // 95: spider ladder
  { candy: [150, 120], ropes: [R(150, 40, { spider: { speed: 40, delay: 0.5 } })], autos: [{ on: 47, r: 75, dx: 65, spider: { speed: 45 } }, { on: 102, r: 75, dx: 70, spider: { speed: 45 } }], plan: [cut(22, 0), cut(92, 1), cut(138, 2)], goal: { y: 430 } },
  // 96: crane
  { candy: [200, 330], ropes: [{ rail: [200, 180, 640, 180], length: 150 }], thorns: [{ x: 420, y: 500, length: 120, angle: 0 }], bubbles: [{ on: 148 }], plan: [pin(10, 0, 0.9), cut(115, 0), pop(169)], goal: { y: 455 } },
  // 97: rooftop gap
  { candy: [800, 180], ropes: [R(680, 60, { spider: { speed: 50, delay: 0.5 } }), { rail: [800, 40, 500, 40], length: 380 }], plan: [cut(37, 0), pin(66, 1, 0.35), cut(119, 1)], goal: { y: 465 } },
  // 98: three pins of light
  { candy: [480, 280], ropes: [R(300, 140, spider(55, 1)), R(660, 140, spider(55, 1)), { rail: [480, 100, 480, 40], length: 180 }], plan: [cut(10, 0), pin(20, 2, 0.6), cut(60, 1), cut(130, 2)], goal: { y: 450 } },
  // 99: bellows and rail
  { candy: [220, 250], ropes: [{ rail: [220, 80, 620, 80], length: 170 }], bellows: [{ on: 111, angle: -30, back: 85 }], plan: [pin(10, 0, 0.7), cut(109, 0), puff(114, 0)], goal: { y: 465 } },
  // 100: village finale
  { candy: [130, 230], ropes: [{ rail: [130, 90, 430, 90], length: 140, spider: { speed: 30, delay: 1 } }], autos: [{ on: 116, r: 75, dx: 40, dy: 20, spider: { speed: 50 } }], thorns: [{ x: 130, y: 460, length: 130, angle: 0 }, { x: 330, y: 500, length: 140, angle: 0 }], plan: [pin(40, 0, 0.7), cut(98, 0), cut(180, 1)], goal: { y: 440 } },
];
