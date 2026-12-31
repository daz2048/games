import assert from 'node:assert/strict';
import test from 'node:test';
import { stepWorm, launch } from '../sim/physics.js';
import { fillRect, fillSegment } from '../sim/terrain.js';
import { simulateShot } from '../sim/ordnance.js';
import { arena, hold, run } from './helpers.js';

test('a wormling drops onto the ground and settles without harm from a short fall', () => {
  const match = arena();
  const w = match.worms[0];
  w.y = 440;
  w.grounded = false;
  run(match, 100);
  assert.equal(w.grounded, true);
  assert.ok(Math.abs(w.y - 490) < 2.5, `rests on the surface, got ${w.y}`);
  assert.equal(w.hp, 100);
});

test('long falls hurt and deep water ends the fall for good', () => {
  const match = arena();
  const w = match.worms[0];
  w.y = 250;
  w.grounded = false;
  run(match, 200);
  assert.ok(w.hp < 100 && w.hp > 60, `fall damage was ${100 - w.hp}`);
  const swimmer = match.worms[1];
  swimmer.x = 1150;
  swimmer.y = 650;
  swimmer.grounded = false;
  run(match, 120);
  assert.equal(swimmer.alive, false);
  assert.equal(swimmer.cause, 'water');
  assert.ok(match.events.some(e => e.type === 'splash'));
});

test('walking runs at walking speed and stops at once on dry ground', () => {
  const match = arena();
  const w = match.worms[0];
  run(match, 90);
  const x0 = w.x;
  for (let i = 0; i < 60; i++) stepWorm(match, w, hold({ right: true }), 1 / 60);
  assert.ok(w.x - x0 > 52 && w.x - x0 < 60, `moved ${w.x - x0}`);
  assert.equal(w.facing, 1);
  for (let i = 0; i < 10; i++) stepWorm(match, w, null, 1 / 60);
  const settled = w.x;
  for (let i = 0; i < 30; i++) stepWorm(match, w, null, 1 / 60);
  assert.ok(Math.abs(w.x - settled) < 0.5);
});

test('slopes can be climbed and sheer walls block', () => {
  const match = arena({
    left: 0, extra: t => {
      for (let i = 0; i < 80; i++) fillRect(t, 300 + i, 500 - i * 0.7, 301 + i, 500);
      fillRect(t, 700, 380, 720, 500);
    },
  });
  const w = match.worms[0];
  w.x = 280;
  w.y = 490;
  run(match, 10);
  let highest = w.y;
  for (let i = 0; i < 110; i++) {
    stepWorm(match, w, hold({ right: true }), 1 / 60);
    highest = Math.min(highest, w.y);
  }
  assert.ok(highest < 450, `climbed the ramp, y=${highest}`);
  assert.ok(w.x > 370);
  w.x = 650;
  w.y = 490;
  w.grounded = true;
  for (let i = 0; i < 240; i++) stepWorm(match, w, hold({ right: true }), 1 / 60);
  assert.ok(w.x < 700, `stopped by the wall at ${w.x}`);
});

test('walking off a ledge starts a fall', () => {
  const match = arena({ right: 600 });
  const w = match.worms[0];
  w.x = 560;
  w.y = 490;
  let airborne = false;
  for (let i = 0; i < 120; i++) {
    stepWorm(match, w, hold({ right: true }), 1 / 60);
    if (!w.grounded) airborne = true;
  }
  assert.equal(airborne, true);
});

test('jumping leaves the ground and lands again', () => {
  const match = arena();
  const w = match.worms[0];
  run(match, 80);
  const y0 = w.y;
  stepWorm(match, w, hold({ jump: true }), 1 / 60);
  assert.equal(w.grounded, false);
  let apex = y0;
  for (let i = 0; i < 120; i++) {
    stepWorm(match, w, null, 1 / 60);
    apex = Math.min(apex, w.y);
  }
  assert.ok(y0 - apex > 40 && y0 - apex < 70, `jump height ${y0 - apex}`);
  assert.equal(w.grounded, true);
});

test('ice makes wormlings slide and slows their start', () => {
  const normal = arena();
  const ice = arena({ world: { friction: 0.1 } });
  const distance = match => {
    const w = match.worms[0];
    run(match, 80);
    for (let i = 0; i < 30; i++) stepWorm(match, w, hold({ right: true }), 1 / 60);
    const x = w.x;
    for (let i = 0; i < 90; i++) stepWorm(match, w, null, 1 / 60);
    return w.x - x;
  };
  assert.ok(distance(ice) > distance(normal) + 8);
});

test('a shove sends a wormling tumbling and it lands, bounces and settles', () => {
  const match = arena();
  const w = match.worms[0];
  run(match, 80);
  launch(w, 220, -260);
  assert.equal(w.state, 'tumble');
  const x0 = w.x;
  run(match, 240);
  assert.equal(w.grounded, true);
  assert.ok(w.x - x0 > 60);
  assert.ok(Math.abs(w.vx) < 6);
});

test('fast rockets cannot tunnel through a thin wall', () => {
  const match = arena({ extra: t => fillSegment(t, 600, 200, 600, 500, 3) });
  const w = match.worms[0];
  w.x = 400;
  w.y = 490;
  const shot = simulateShot(match, w, 'rocket', { angle: 0, power: 1 });
  assert.equal(shot.outcome, 'explode');
  assert.ok(shot.x < 600, `stopped at the wall, x=${shot.x}`);
});
