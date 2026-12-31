'use strict';

// World 3, Biebrza marshes: thorns to avoid and rings that shoot new ropes.
const R = (x, y, more) => ({ x, y, ...more });
const cut = (frame, rope) => [frame, 'cut', rope];
const pop = frame => [frame, 'pop', 0];
const puff = (frame, bellows) => [frame, 'puff', bellows];
const thorn = (x, y, length, angle = 0) => ({ x, y, length, angle });

module.exports = [
  // 51: thorns under the sweet, so swing first
  { candy: [345, 190], ropes: [R(460, 60)], thorns: [thorn(345, 440, 110)], plan: [cut(36, 0)], goal: { y: 450 }, tip: 'tipThorn' },
  // 52: thorns in the middle
  { candy: [480, 180], ropes: [R(350, 70), R(610, 70)], thorns: [thorn(480, 430, 120)], plan: [cut(10, 0), cut(52, 1)], goal: { y: 460 } },
  // 53: a wall of brambles
  { candy: [240, 160], ropes: [R(380, 60)], thorns: [thorn(240, 440, 130), thorn(720, 330, 160, 90)], plan: [cut(40, 0)], goal: { y: 450 } },
  // 54: first grabbing ring
  { candy: [260, 100], ropes: [R(260, 40)], autos: [{ on: 35, r: 70, dx: 65 }], plan: [cut(10, 0), cut(92, 1)], goal: { y: 450 }, tip: 'tipAuto' },
  // 55: ring to ring
  { candy: [160, 100], ropes: [R(160, 40)], autos: [{ on: 30, r: 70, dx: 65 }, { on: 120, r: 70, dx: 65 }], plan: [cut(10, 0), cut(108, 1), cut(132, 2)], goal: { y: 435 } },
  // 56: thorn floor with a gap
  { candy: [700, 170], ropes: [R(570, 60)], thorns: [{ x: 700, y: 420, length: 120, angle: 0 }, { x: 100, y: 420, length: 160, angle: 0 }], plan: [cut(37, 0)], goal: { y: 465 } },
  // 57: low bar
  { candy: [200, 140], ropes: [R(330, 50)], thorns: [thorn(200, 370, 100), thorn(560, 200, 90, 90)], plan: [cut(40, 0)], goal: { y: 450 } },
  // 58: ring over thorns
  { candy: [480, 80], ropes: [R(480, 30)], thorns: [{ x: 480, y: 470, length: 160, angle: 0 }], autos: [{ on: 46, r: 80, dx: 60 }], plan: [cut(15, 0), cut(100, 1)], goal: { y: 385 } },
  // 59: bubble past the thorns
  { candy: [300, 120], ropes: [R(300, 40)], bubbles: [[300, 320]], thorns: [thorn(300, 480, 130)], bellows: [{ on: 100, angle: 0, back: 90 }], plan: [cut(10, 0), puff(100, 0), pop(170)], goal: { y: 440 } },
  // 60: needle's eye
  { candy: [330, 200], ropes: [R(470, 70)], thorns: [{ x: 520, y: 130, length: 60, angle: 0 }, { x: 330, y: 440, length: 90, angle: 0 }], plan: [cut(40, 0)], goal: { y: 460 } },
  // 61: the long way round
  { candy: [800, 120], ropes: [R(800, 40)], autos: [{ on: 30, r: 75, dx: -70 }], thorns: [{ x: 800, y: 400, length: 130, angle: 0 }], plan: [cut(10, 0), cut(84, 1)], goal: { y: 440 } },
  // 62: thorn ceiling
  { candy: [480, 330], ropes: [R(480, 440)], bubbles: [[480, 330]], thorns: [thorn(480, 90, 150)], bellows: [{ on: 50, angle: 0, back: 90 }], plan: [cut(10, 0), puff(50, 0), pop(90)], goal: { y: 450 } },
  // 63: two rings in a fall
  { candy: [480, 70], ropes: [R(480, 25)], autos: [{ on: 30, r: 65, dx: -60 }, { on: 81, r: 65, dx: -60, dy: 40 }], plan: [cut(10, 0), cut(70, 1), cut(133, 2)], goal: { y: 415 } },
  // 64: fence posts
  { candy: [120, 200], ropes: [R(260, 90)], thorns: [{ x: 440, y: 440, length: 130, angle: 90 }, { x: 120, y: 450, length: 110, angle: 0 }], plan: [cut(44, 0)], goal: { y: 425 } },
  // 65: ring and bellows
  { candy: [200, 90], ropes: [R(200, 30)], autos: [{ on: 35, r: 75, dx: 60 }], bellows: [{ on: 110, angle: -5, back: 90 }], thorns: [{ x: 200, y: 440, length: 110, angle: 0 }], plan: [cut(1, 0), puff(112, 0), cut(133, 1)], goal: { y: 415 } },
  // 66: cross the brambles
  { candy: [180, 170], ropes: [R(180, 60), R(330, 50, { length: 300 })], thorns: [{ x: 180, y: 440, length: 120, angle: 0 }, { x: 330, y: 470, length: 90, angle: 0 }], plan: [cut(0, 0), cut(60, 1)], goal: { y: 460 } },
  // 67: hop the hedge
  { candy: [300, 260], ropes: [R(420, 150)], thorns: [{ x: 520, y: 420, length: 140, angle: 90 }], plan: [cut(57, 0)], goal: { y: 465 } },
  // 68: ring above the ledge
  { candy: [700, 80], ropes: [R(700, 30)], autos: [{ on: 34, r: 85, dx: -80 }], thorns: [{ x: 700, y: 420, length: 140, angle: 0 }], plan: [cut(10, 0), cut(97, 1)], goal: { y: 410 } },
  // 69: three ropes and two thickets
  { candy: [480, 200], ropes: [R(320, 80), R(480, 40), R(640, 80)], thorns: [{ x: 480, y: 440, length: 110, angle: 0 }, { x: 170, y: 330, length: 110, angle: 90 }], plan: [cut(10, 1), cut(13, 0), cut(56, 2)], goal: { y: 450 } },
  // 70: thorn row
  { candy: [150, 90], ropes: [R(150, 30)], autos: [{ on: 30, r: 70, dx: 40 }, { on: 89, r: 75, dx: 105 }], thorns: [{ x: 150, y: 460, length: 130, angle: 0 }, { x: 330, y: 480, length: 110, angle: 0 }], plan: [cut(10, 0), cut(127, 1), cut(167, 2)], goal: { y: 355 } },
  // 71: bubble lane
  { candy: [760, 140], ropes: [R(760, 50)], bubbles: [[760, 320]], bellows: [{ on: 90, angle: 180, back: 90 }, { on: 150, angle: 180, back: 90 }], thorns: [thorn(610, 60, 100), thorn(760, 470, 130)], plan: [cut(10, 0), puff(90, 0), puff(150, 1), pop(200)], goal: { y: 450 } },
  // 72: pendulum between pikes
  { candy: [330, 180], ropes: [R(480, 60)], thorns: [{ x: 660, y: 110, length: 100, angle: 90 }, { x: 300, y: 420, length: 100, angle: 0 }], autos: [{ on: 76, r: 60, dy: 40, dx: 40 }], plan: [cut(56, 0), cut(153, 1)], goal: { y: 425 } },
  // 73: drop through the gate
  { candy: [480, 160], ropes: [R(330, 60), R(630, 60)], thorns: [{ x: 390, y: 380, length: 90, angle: 0 }, { x: 640, y: 380, length: 90, angle: 0 }], plan: [cut(22, 1), cut(79, 0)], goal: { y: 435 } },
  // 74: rescue ring
  { candy: [200, 220], ropes: [R(320, 100)], autos: [{ on: 67, r: 70, dy: 50, dx: 10 }], thorns: [{ x: 520, y: 500, length: 200, angle: 0 }], plan: [cut(55, 0), cut(114, 1)], goal: { y: 410 } },
  // 75: marsh finale
  { candy: [120, 90], ropes: [R(120, 30)], autos: [{ on: 30, r: 65, dx: 30 }, { on: 91, r: 70, dx: 105 }, { on: 193, r: 70, dx: 20 }], thorns: [{ x: 120, y: 450, length: 120, angle: 0 }, { x: 420, y: 500, length: 160, angle: 0 }, { x: 900, y: 250, length: 120, angle: 90 }], plan: [cut(10, 0), cut(84, 1), cut(187, 2), cut(258, 3)], goal: { y: 450 } },
];
