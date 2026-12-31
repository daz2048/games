'use strict';

// World 1, sunny clearing: ropes, swinging, timing and several ropes.
const R = (x, y, more) => ({ x, y, ...more });
const cut = (frame, rope) => [frame, 'cut', rope];

module.exports = [
  // 1: the first cut
  { candy: [480, 150], ropes: [R(480, 40)], plan: [cut(20, 0)], goal: { y: 440 }, tip: 'tipCut', easy: true },
  // 2: two ropes, cut both
  { candy: [480, 200], ropes: [R(370, 70), R(590, 70)], plan: [cut(20, 0), cut(26, 1)], goal: { y: 455 }, tip: 'tipBoth', easy: true },
  // 3: first swing
  { candy: [345, 190], ropes: [R(460, 60)], plan: [cut(36, 0)], goal: { y: 450 }, tip: 'tipSwing' },
  // 4: swing the other way
  { candy: [640, 190], ropes: [R(505, 55)], plan: [cut(38, 0)], goal: { y: 470 } },
  // 5: hand over from one rope to the other
  { candy: [300, 240], ropes: [R(300, 60), R(500, 70)], plan: [cut(3, 0), cut(76, 1)], goal: { y: 460 }, tip: 'tipOrder' },
  // 6: a loose rope catches the fall
  { candy: [480, 110], ropes: [R(480, 40), R(350, 55, { length: 250 })], plan: [cut(3, 0), cut(63, 1)], goal: { y: 480 }, tip: 'tipSlack' },
  // 7: a long swing to a high ledge
  { candy: [230, 130], ropes: [R(400, 70)], plan: [cut(58, 0)], goal: { y: 330 } },
  // 8: three ropes
  { candy: [480, 230], ropes: [R(300, 100), R(480, 50), R(660, 100)], plan: [cut(29, 0), cut(40, 1), cut(50, 2)], goal: { y: 440 } },
  // 9: from the right-hand post
  { candy: [760, 190], ropes: [R(620, 80), R(850, 60)], plan: [cut(15, 1), cut(54, 0)], goal: { y: 465 } },
  // 10: swing back before letting go
  { candy: [640, 140], ropes: [R(480, 80)], plan: [cut(128, 0)], goal: { y: 470 } },
  // 11: low ropes, high bison
  { candy: [200, 260], ropes: [R(330, 90), R(200, 140)], plan: [cut(20, 1), cut(64, 0)], goal: { y: 420 } },
  // 12: two swings
  { candy: [190, 180], ropes: [R(290, 60), R(560, 80, { length: 420 })], plan: [cut(20, 0), cut(125, 1)], goal: { y: 440 } },
  // 13: the far side
  { candy: [800, 120], ropes: [R(640, 90)], plan: [cut(70, 0)], goal: { y: 380 } },
  // 14: cradle
  { candy: [480, 300], ropes: [R(220, 130), R(740, 130)], plan: [cut(20, 1), cut(46, 0)], goal: { y: 465 } },
  // 15: waterfall of ropes
  { candy: [180, 130], ropes: [R(180, 40), R(330, 60, { length: 240 }), R(620, 80, { length: 470 })], plan: [cut(40, 0), cut(46, 1), cut(73, 2)], goal: { y: 480 } },
  // 16: swing under and up
  { candy: [720, 250], ropes: [R(560, 40)], plan: [cut(60, 0)], goal: { y: 460 } },
  // 17: pick the right moment
  { candy: [330, 90], ropes: [R(480, 90), R(330, 30)], plan: [cut(34, 1), cut(49, 0)], goal: { y: 430 } },
  // 18: a wide swing
  { candy: [480, 130], ropes: [R(480, 45), R(260, 120, { length: 280 })], plan: [cut(27, 0), cut(62, 1)], goal: { y: 425 } },
  // 19: two arcs
  { candy: [150, 230], ropes: [R(250, 90), R(520, 60, { length: 450 })], plan: [cut(25, 0), cut(119, 1)], goal: { y: 440 } },
  // 20: rope triangle
  { candy: [620, 260], ropes: [R(470, 80), R(770, 80), R(620, 440, { length: 190 })], plan: [cut(18, 2), cut(33, 0), cut(69, 1)], goal: { y: 445 } },
  // 21: all the way across
  { candy: [110, 130], ropes: [R(270, 60)], plan: [cut(41, 0)], goal: { y: 465 } },
  // 22: catch, swing, drop
  { candy: [700, 80], ropes: [R(700, 30), R(540, 40, { length: 260 })], plan: [cut(20, 0), cut(96, 1)], goal: { y: 450 } },
  // 23: three hand-overs
  { candy: [200, 200], ropes: [R(200, 60), R(360, 70), R(580, 60, { length: 430 })], plan: [cut(23, 0), cut(53, 1), cut(107, 2)], goal: { y: 480 } },
  // 24: swing high
  { candy: [320, 240], ropes: [R(470, 90), R(320, 130)], plan: [cut(20, 1), cut(70, 0)], goal: { y: 380 } },
  // 25: finale
  { candy: [480, 270], ropes: [R(250, 80), R(480, 60), R(710, 80), R(480, 470, { length: 220 })], plan: [cut(21, 3), cut(25, 1), cut(40, 2), cut(84, 0)], goal: { y: 415 } },
];
