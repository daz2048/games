'use strict';

// World 5, winter: bouncy mushrooms, winches that reel rope and moving thorns.
const R = (x, y, more) => ({ x, y, ...more });
const cut = (frame, rope) => [frame, 'cut', rope];
const pop = frame => [frame, 'pop', 0];
const puff = (frame, bellows) => [frame, 'puff', bellows];
const pin = (frame, rope, t) => [frame, 'pin', rope, t];
const reel = (frame, rope, length) => [frame, 'reel', rope, length];
const thorn = (x, y, length, angle = 0, more) => ({ x, y, length, angle, ...more });
const winch = (min, max, length) => ({ winch: [min, max], ...(length ? { length } : {}) });

module.exports = [
  // 101: first bounce
  { candy: [250, 130], ropes: [R(250, 40)], mushrooms: [{ on: 40, length: 90, angle: 20, dy: 27 }], plan: [cut(10, 0)], goal: { y: 440 }, tip: 'tipMushroom', easy: true },
  // 102: bounce the other way
  { candy: [720, 130], ropes: [R(720, 40)], mushrooms: [{ on: 40, length: 90, angle: -20, dy: 27 }], plan: [cut(14, 0)], goal: { y: 460 }, easy: true },
  // 103: swing into a mushroom
  { candy: [200, 170], ropes: [R(320, 60)], mushrooms: [{ on: 68, length: 100, angle: -5, dy: 27 }], plan: [cut(36, 0)], goal: { y: 425 } },
  // 104: double bounce
  { candy: [180, 110], ropes: [R(180, 40)], mushrooms: [{ on: 40, length: 80, angle: 18, dy: 27 }, { on: 90, length: 80, angle: 12, dy: 27 }], plan: [cut(10, 0)], goal: { y: 440 }, easy: true },
  // 105: first winch
  { candy: [330, 160], ropes: [R(480, 50, { winch: [60, 340] })], plan: [reel(10, 0, 127), cut(105, 0)], goal: { y: 325 }, tip: 'tipWinch' },
  // 106: let it out
  { candy: [480, 130], ropes: [R(480, 50, winch(40, 320)), R(330, 120, { length: 260 })], plan: [reel(10, 0, 260), cut(70, 0), cut(120, 1)], goal: { y: 460 } },
  // 107: whip it round
  { candy: [260, 250], ropes: [R(430, 80, { winch: [60, 300] })], plan: [reel(32, 0, 113), cut(55, 0)], goal: { y: 425 } },
  // 108: first moving thorns
  { candy: [480, 120], ropes: [R(480, 40)], thorns: [thorn(300, 330, 110, 0, { move: [360, 0, 3, 0] })], plan: [cut(70, 0)], goal: { y: 460 }, tip: 'tipMoving' },
  // 109: spinning bramble
  { candy: [480, 100], ropes: [R(480, 30)], thorns: [{ x: 545, y: 310, length: 150, angle: 0, spin: 90 }], plan: [cut(40, 0)], goal: { y: 465 } },
  // 110: two sweepers
  { candy: [480, 90], ropes: [R(480, 25)], thorns: [{ x: 260, y: 230, length: 100, angle: 0, move: [440, 0, 2.8, 0] }, { x: 700, y: 370, length: 100, angle: 0, move: [-440, 0, 3.4, 0] }], plan: [cut(80, 0)], goal: { y: 460 } },
  // 111: trampoline pit
  { candy: [340, 190], ropes: [R(460, 70)], thorns: [thorn(340, 470, 100)], mushrooms: [{ on: 66, length: 90, angle: -8, dy: 27 }], plan: [cut(36, 0)], goal: { y: 430 } },
  // 112: haul over the hedge
  { candy: [200, 300], ropes: [R(350, 90, { winch: [50, 320] })], thorns: [{ x: 200, y: 470, length: 110, angle: 0 }], plan: [reel(10, 0, 84), cut(67, 0)], goal: { y: 410 } },
  // 113: bounce past the spinner
  { candy: [190, 170], ropes: [R(300, 60)], mushrooms: [{ on: 68, length: 90, angle: 10, dy: 27 }], thorns: [thorn(560, 150, 110, 0, { spin: 120 })], plan: [cut(36, 0)], goal: { y: 450 } },
  // 114: winch and mushroom
  { candy: [720, 200], ropes: [R(720, 50, winch(60, 330))], mushrooms: [{ on: 120, length: 100, angle: -20, dy: 27 }], plan: [reel(10, 0, 70), cut(90, 0)], goal: { y: 440 } },
  // 115: guarded ledge
  { candy: [260, 180], ropes: [R(380, 60)], thorns: [thorn(640, 180, 90, 90, { move: [0, 220, 2.6, 0] })], plan: [cut(40, 0)], goal: { y: 450 } },
  // 116: two winches
  { candy: [480, 260], ropes: [R(300, 80, winch(60, 420)), R(660, 80, winch(60, 420))], plan: [reel(10, 0, 110), reel(12, 1, 380), cut(80, 1), cut(130, 0)], goal: { y: 450 } },
  // 117: snow bounce
  { candy: [480, 120], ropes: [R(480, 40)], mushrooms: [{ on: 43, length: 80, angle: 20, dy: 27, dx: -2 }], bellows: [{ on: 84, angle: 180, back: 90 }], plan: [cut(5, 0), puff(76, 0)], goal: { y: 465 } },
  // 118: rail through the icicles
  { candy: [180, 240], ropes: [{ rail: [180, 70, 760, 70], length: 170 }], thorns: [thorn(470, 330, 100, 0, { move: [0, 110, 2.4, 0] })], plan: [pin(30, 0, 1), cut(160, 0)], goal: { y: 450 } },
  // 119: pinball
  { candy: [130, 170], ropes: [R(240, 60)], mushrooms: [{ on: 83, length: 80, angle: 5, dy: 27 }, { on: 141, length: 80, angle: -30, dy: 27 }, { on: 157, length: 80, angle: -5, dy: 27 }], plan: [cut(68, 0)], goal: { y: 430 } },
  // 120: ice crane
  { candy: [200, 360], ropes: [R(200, 100, winch(60, 300))], autos: [{ on: 70, r: 80, dx: 75 }], plan: [reel(10, 0, 70), cut(80, 0), cut(140, 1)], goal: { y: 450 } },
  // 121: spider? no, spinners
  { candy: [330, 120], ropes: [R(440, 40)], thorns: [{ x: 190, y: 320, length: 100, angle: 90, spin: 60 }, { x: 650, y: 340, length: 120, angle: 0, spin: -100 }], plan: [cut(8, 0)], goal: { y: 385 } },
  // 122: frozen bubble
  { candy: [760, 160], ropes: [R(760, 60)], bubbles: [[760, 340]], thorns: [{ x: 520, y: 90, length: 100, angle: 0, move: [260, 0, 3, 0] }], bellows: [{ on: 79, angle: 175, back: 90 }], mushrooms: [{ on: 212, length: 90, angle: -18, dy: 27, dx: -8 }], plan: [cut(10, 0), puff(85, 0), pop(175)], goal: { y: 460 } },
  // 123: reel, bounce, rest
  { candy: [300, 200], ropes: [R(430, 60, { winch: [60, 340] })], mushrooms: [{ on: 105, length: 100, angle: 20, dy: 27, dx: 6 }], thorns: [{ x: 880, y: 250, length: 130, angle: 90 }], plan: [reel(10, 0, 292), cut(84, 0)], goal: { y: 415 } },
  // 124: avalanche alley
  { candy: [370, 150], ropes: [R(480, 45)], mushrooms: [{ on: 44, length: 80, angle: -20, dy: 27, dx: 6 }, { on: 109, length: 80, angle: -10, dy: 27, dx: -12 }], thorns: [{ x: 370, y: 500, length: 120, angle: 0 }], plan: [cut(72, 0)], goal: { y: 385 } },
  // 125: winter finale
  { candy: [180, 250], ropes: [R(320, 90, { winch: [50, 320] }), R(180, 60)], thorns: [{ x: 560, y: 160, length: 100, angle: 90, move: [0, 240, 3, 0] }, { x: 180, y: 500, length: 130, angle: 0 }], mushrooms: [{ on: 121, length: 100, angle: 20, dy: 27, dx: 28 }], plan: [reel(10, 0, 52), cut(20, 1), cut(70, 0)], goal: { y: 430 } },
];
