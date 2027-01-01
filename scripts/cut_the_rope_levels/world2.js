'use strict';

// World 2, Białowieża forest: bubbles that float the sweet up and bellows that blow it sideways.
const R = (x, y, more) => ({ x, y, ...more });
const cut = (frame, rope) => [frame, 'cut', rope];
const pop = frame => [frame, 'pop', 0];
const puff = (frame, bellows) => [frame, 'puff', bellows];

module.exports = [
  // 26: first bubble
  { candy: [480, 130], ropes: [R(480, 40)], bubbles: [[480, 340]], plan: [cut(10, 0), pop(150)], goal: { y: 460 }, tip: 'tipBubble' },
  // 27: swing into a bubble
  { candy: [340, 190], ropes: [R(460, 60)], bubbles: [{ on: 60 }], plan: [cut(36, 0), pop(150)], goal: { y: 465 } },
  // 28: first bellows
  { candy: [480, 210], ropes: [R(480, 60)], bellows: [{ on: 20, angle: 0, back: 100 }], plan: [puff(20, 0), cut(48, 0)], goal: { y: 460 }, tip: 'tipBellows' },
  // 29: blow it sideways while it falls
  { candy: [480, 90], ropes: [R(480, 30)], bellows: [{ on: 36, angle: 0, back: 90 }], plan: [cut(10, 0), puff(36, 0)], goal: { y: 450 } },
  // 30: bubble, then a puff
  { candy: [260, 130], ropes: [R(260, 40)], bubbles: [[260, 330]], bellows: [{ on: 100, angle: 0, back: 90 }], plan: [cut(10, 0), puff(100, 0), pop(170)], goal: { y: 460 } },
  // 31: pumping the swing
  { candy: [480, 250], ropes: [R(480, 80)], bellows: [{ on: 12, angle: -10, back: 95 }, { on: 92, angle: 180, back: 105 }], plan: [puff(20, 0), puff(94, 1), cut(136, 0)], goal: { y: 405 } },
  // 32: tied down
  { candy: [300, 370], ropes: [R(300, 490)], bubbles: [[300, 370]], bellows: [{ on: 70, angle: 0, back: 100 }], plan: [cut(10, 0), puff(70, 0), pop(140)], goal: { y: 450 } },
  // 33: juggling from below
  { candy: [200, 120], ropes: [R(200, 40)], bellows: [{ on: 44, angle: -60, back: 90 }], plan: [cut(10, 0), puff(44, 0)], goal: { y: 450 } },
  // 34: relay
  { candy: [140, 90], ropes: [R(140, 30)], bellows: [{ on: 44, angle: -45, back: 100 }, { on: 38, angle: -5, back: 90 }], plan: [cut(41, 0), puff(41, 0), puff(58, 1)], goal: { y: 395 } },
  // 35: two bubbles
  { candy: [480, 130], ropes: [R(480, 40)], bubbles: [[480, 320], { on: 155 }], plan: [cut(0, 0), pop(124), pop(230)], goal: { y: 455 } },
  // 36: two ropes, one bubble
  { candy: [480, 200], ropes: [R(360, 80), R(600, 80)], bubbles: [{ on: 53 }], plan: [cut(4, 0), cut(40, 1), pop(138)], goal: { y: 455 } },
  // 37: floating with a tailwind
  { candy: [150, 250], ropes: [R(150, 170)], bubbles: [{ on: 24 }], bellows: [{ on: 70, angle: 0, back: 80 }, { on: 110, angle: 0, back: 80 }], plan: [cut(10, 0), puff(70, 0), puff(110, 1), pop(170)], goal: { y: 440 } },
  // 38: balloon pendulum
  { candy: [360, 340], ropes: [R(500, 420)], bubbles: [[360, 340]], plan: [cut(96, 0), pop(150)], goal: { y: 465 } },
  // 39: side puff off a swing
  { candy: [700, 170], ropes: [R(560, 60)], bellows: [{ on: 73, angle: 180, back: 75 }], plan: [cut(55, 0), puff(75, 0)], goal: { y: 395 } },
  // 40: lift with a puff
  { candy: [480, 80], ropes: [R(480, 30)], bellows: [{ on: 29, angle: -90, back: 90 }, { on: 73, angle: 15, back: 90 }], plan: [cut(40, 0), puff(44, 0), puff(70, 1)], goal: { y: 455 } },
  // 41: zigzag
  { candy: [480, 70], ropes: [R(480, 25)], bellows: [{ on: 23, angle: 0, back: 80 }, { on: 48, angle: 180, back: 85 }], plan: [cut(25, 0), puff(33, 0), puff(48, 1)], goal: { y: 460 } },
  // 42: rise, drift, drop
  { candy: [760, 130], ropes: [R(760, 40)], bubbles: [[760, 320]], bellows: [{ on: 90, angle: 180, back: 100 }, { on: 140, angle: 180, back: 100 }], plan: [cut(10, 0), puff(90, 0), puff(140, 1), pop(200)], goal: { y: 460 } },
  // 43: cut the lower tie
  { candy: [480, 300], ropes: [R(330, 430), R(630, 430)], bubbles: [[480, 300]], plan: [cut(10, 0), cut(80, 1), pop(130)], goal: { y: 465 } },
  // 44: swing, puff, bubble
  { candy: [220, 200], ropes: [R(330, 70)], bellows: [{ on: 56, angle: -45, back: 80 }], bubbles: [{ on: 90 }], plan: [cut(45, 0), puff(56, 0), pop(194)], goal: { y: 440 } },
  // 45: three ropes and a fan
  { candy: [480, 240], ropes: [R(300, 110), R(480, 60), R(660, 110)], bellows: [{ on: 62, angle: 0, back: 100 }], plan: [cut(10, 1), cut(16, 2), puff(62, 0), cut(80, 0)], goal: { y: 450 } },
  // 46: bubble lift to the ledge
  { candy: [200, 150], ropes: [R(320, 70)], bubbles: [{ on: 60 }], bellows: [{ on: 130, angle: 0, back: 85 }], plan: [cut(41, 0), puff(130, 0), pop(194)], goal: { y: 350 } },
  // 47: keep it in the air
  { candy: [300, 70], ropes: [R(300, 25)], bellows: [{ on: 40, angle: -80, back: 80 }, { on: 84, angle: -75, back: 80 }], plan: [cut(25, 0), puff(43, 0), puff(80, 1)], goal: { y: 415 } },
  // 48: bubble twice over
  { candy: [200, 140], ropes: [R(200, 40)], bubbles: [[200, 310], { on: 192 }], bellows: [{ on: 76, angle: 0, back: 75 }], plan: [cut(10, 0), puff(93, 0), pop(162), pop(270)], goal: { y: 465 } },
  // 49: cross wind
  { candy: [800, 260], ropes: [R(680, 90), R(860, 120)], bellows: [{ on: 50, angle: 175, back: 95 }, { on: 92, angle: -85, back: 90 }], plan: [cut(3, 1), puff(92, 0), cut(92, 0), puff(92, 1)], goal: { y: 440 }, stars: [0.12, 0.49, 0.95] },
  // 50: forest finale
  { candy: [180, 330], ropes: [R(180, 460)], bubbles: [[180, 330], { on: 239 }], bellows: [{ on: 58, angle: -5, back: 80 }, { on: 131, angle: -10, back: 90 }], plan: [cut(27, 0), puff(70, 0), puff(120, 1), pop(199), pop(310)], goal: { y: 360 } },
];
