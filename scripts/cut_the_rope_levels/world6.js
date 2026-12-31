'use strict';

// World 6, magic grove: hollow logs, gravity crystals and everything learned before.
const R = (x, y, more) => ({ x, y, ...more });
const cut = (frame, rope) => [frame, 'cut', rope];
const pop = frame => [frame, 'pop', 0];
const puff = (frame, bellows) => [frame, 'puff', bellows];
const pin = (frame, rope, t) => [frame, 'pin', rope, t];
const reel = (frame, rope, length) => [frame, 'reel', rope, length];
const flip = (frame, button = 0) => [frame, 'gravity', button];
const thorn = (x, y, length, angle = 0, more) => ({ x, y, length, angle, ...more });

module.exports = [
  // 126: through the log
  { candy: [180, 130], ropes: [R(180, 40)], logs: [{ on: 40, exit: [620, 120], angle: 0 }], plan: [cut(20, 0)], goal: { y: 440 }, tip: 'tipLog', easy: true },
  // 127: up and out
  { candy: [760, 130], ropes: [R(760, 40)], logs: [{ on: 40, exit: [360, 420], angle: -105 }], plan: [cut(10, 0)], goal: { y: 430 }, easy: true },
  // 128: swing into the hollow
  { candy: [200, 190], ropes: [R(320, 60)], logs: [{ on: 66, exit: [700, 100], angle: 45 }], plan: [cut(42, 0)], goal: { y: 430 } },
  // 129: first crystal
  { candy: [480, 430], ropes: [R(480, 330)], switches: [[860, 380]], plan: [flip(20, 0), cut(90, 0)], goal: { y: 100 }, tip: 'tipGravity' },
  // 130: fall upwards
  { candy: [260, 400], ropes: [R(380, 440)], switches: [[870, 90]], plan: [flip(0, 0), cut(59, 0)], goal: { y: 325 }, stars: [0.26, 0.42, 0.67] },
  // 131: up, over and down
  { candy: [180, 130], ropes: [R(300, 60)], switches: [[870, 440]], plan: [cut(57, 0), flip(82, 0), flip(108, 0)], goal: { y: 320 } },
  // 132: log to log
  { candy: [130, 170], ropes: [R(250, 60)], logs: [{ on: 67, exit: [420, 400], angle: -80 }, { on: 65, exit: [720, 100], angle: 20 }], plan: [cut(39, 0)], goal: { y: 420 } },
  // 133: log and fan
  { candy: [800, 120], ropes: [R(800, 40)], logs: [{ on: 42, exit: [280, 90], angle: 0, dx: -6 }], bellows: [{ on: 64, angle: 180, back: 95 }], plan: [cut(10, 0), puff(61, 0)], goal: { y: 455 } },
  // 134: flip the bubble
  { candy: [480, 120], ropes: [R(480, 40)], bubbles: [[480, 320]], switches: [[860, 260]], plan: [cut(10, 0), flip(80), flip(130), pop(170)], goal: { y: 450 } },
  // 135: upside down swing
  { candy: [330, 300], ropes: [R(470, 430)], switches: [[870, 440]], plan: [flip(0, 0), cut(52, 0), flip(55, 0)], goal: { y: 465 }, stars: [0.25, 0.46, 0.74] },
  // 136: thorn gate
  { candy: [200, 180], ropes: [R(320, 60)], logs: [{ on: 68, exit: [500, 200], angle: -30 }], thorns: [{ x: 200, y: 470, length: 140, angle: 0 }], plan: [cut(42, 0)], goal: { y: 410 } },
  // 137: spider portal
  { candy: [350, 220], ropes: [R(470, 80, { spider: { speed: 60, delay: 0.5 } })], logs: [{ on: 68, exit: [150, 160], angle: 0, dx: 2 }], plan: [cut(42, 0)], goal: { y: 465 } },
  // 138: ceiling of brambles
  { candy: [200, 310], ropes: [R(320, 370)], switches: [[60, 270]], thorns: [{ x: 200, y: 40, length: 140, angle: 0 }], plan: [cut(71, 0), flip(82, 0), flip(110, 0)], goal: { y: 465 }, stars: [0.18, 0.49, 0.76] },
  // 139: winch to the hollow
  { candy: [200, 250], ropes: [R(300, 80, { winch: [50, 320] })], logs: [{ on: 76, exit: [640, 130], angle: 30, dx: 8 }], plan: [reel(17, 0, 93), cut(51, 0)], goal: { y: 450 } },
  // 140: pin, log, drop
  { candy: [160, 220], ropes: [{ rail: [160, 60, 460, 60], length: 160 }], logs: [{ on: 130, exit: [780, 140], angle: 100 }], plan: [pin(10, 0, 1), cut(100, 0)], goal: { y: 440 } },
  // 141: bounce through
  { candy: [760, 180], ropes: [R(650, 60)], mushrooms: [{ on: 66, length: 90, angle: -20, dy: 27 }], logs: [{ on: 105, exit: [260, 120], angle: 20 }], plan: [cut(38, 0)], goal: { y: 385 } },
  // 142: two crystals
  { candy: [130, 270], ropes: [R(130, 170)], switches: [[60, 70], [900, 70]], bellows: [{ on: 42, angle: 20, back: 80 }], plan: [cut(26, 0), puff(26, 0), flip(26, 0), flip(27, 1)], goal: { y: 440 } },
  // 143: grabbing portal
  { candy: [150, 100], ropes: [R(150, 30)], logs: [{ on: 52, exit: [480, 90], angle: 30, dx: -6 }], autos: [{ on: 64, r: 75, dx: 40, dy: 40 }], plan: [cut(11, 0), cut(110, 1)], goal: { y: 445 } },
  // 144: round trip
  { candy: [820, 180], ropes: [R(700, 60)], logs: [{ on: 66, exit: [420, 430], angle: -100 }], switches: [[60, 450]], plan: [cut(43, 0), flip(100, 0), flip(126, 0)], goal: { y: 455 } },
  // 145: moving door
  { candy: [180, 190], ropes: [R(290, 70)], thorns: [{ x: 420, y: 300, length: 110, angle: 90, move: [0, 160, 2.6, 0] }], logs: [{ on: 66, exit: [300, 190], angle: -15, dx: -6 }], plan: [cut(40, 0)], goal: { y: 465 } },
  // 146: float through
  { candy: [480, 380], ropes: [R(480, 480)], bubbles: [[480, 380]], logs: [{ on: 90, exit: [160, 110], angle: 0 }], plan: [cut(10, 0), pop(130)], goal: { y: 450 } },
  // 147: heavens and earth
  { candy: [240, 330], ropes: [R(240, 200), R(380, 420)], switches: [[60, 450]], mushrooms: [{ on: 66, length: 100, angle: 180, dy: -27 }], plan: [cut(10, 0), flip(20, 0), cut(20, 1), flip(60, 0)], goal: { y: 465 } },
  // 148: spider and crystal
  { candy: [640, 300], ropes: [R(640, 190, { spider: { speed: 50, delay: 0.6 } }), R(760, 420, { length: 170 })], switches: [[60, 100]], plan: [flip(5, 0), cut(46, 0), cut(72, 1), flip(93, 0)], goal: { y: 415 } },
  // 149: the long grove
  { candy: [120, 100], ropes: [R(120, 30)], logs: [{ on: 34, exit: [380, 440], angle: -75 }], bubbles: [{ on: 76 }], bellows: [{ on: 125, angle: 0, back: 95 }], plan: [cut(7, 0), puff(130, 0), pop(183)], goal: { y: 440 } },
  // 150: grand finale
  { candy: [180, 200], ropes: [R(180, 70, { spider: { speed: 45, delay: 1 } }), R(330, 110)], logs: [{ on: 117, exit: [520, 130], angle: 0, dx: -6 }], switches: [[900, 60]], autos: [{ on: 130, r: 75, dx: -30, dy: 40 }], thorns: [{ x: 180, y: 480, length: 140, angle: 0 }, { x: 560, y: 420, length: 100, angle: 90 }], plan: [cut(10, 1), cut(92, 0), cut(180, 2), flip(191, 0), flip(232, 0)], goal: { y: 450 } },
];
