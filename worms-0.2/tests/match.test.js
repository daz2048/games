import assert from 'node:assert/strict';
import test from 'node:test';
import { explode, hurt, kill } from '../sim/combat.js';
import { TURN } from '../sim/constants.js';
import { createMatch, fire, neutralInput, step, addObject } from '../sim/match.js';
import { createTerrain, fillRect, overlaps, solidAt, surfaceBelow } from '../sim/terrain.js';
import { arena, hold, run } from './helpers.js';
import { RECIPE_IDS } from '../sim/mapgen.js';

const until = (match, predicate, limit = 60 * 30) => {
  for (let i = 0; i < limit; i++) {
    if (predicate(match)) return i;
    step(match, neutralInput());
  }
  throw new Error('condition was not reached');
};

function place(match, worm, x) {
  worm.x = worm.px = x;
  worm.y = worm.py = surfaceBelow(match.terrain, x, 0) - worm.r - 1;
  worm.vx = worm.vy = 0;
  worm.grounded = true;
}

const ready = match => {
  run(match, Math.ceil(TURN.ready * 60) + 2);
  assert.equal(match.turn.phase, 'aiming');
  return match;
};

test('teams spawn on solid ground, apart from each other, in their own halves', () => {
  const match = createMatch({ seed: 3, map: { recipe: 'archipelago', seed: 3 }, teams: [{ size: 3 }, { size: 3 }] });
  assert.equal(match.worms.length, 6);
  const [left, right] = match.teams;
  for (const id of left.worms) assert.ok(match.worms[id].x < match.terrain.w / 2);
  for (const id of right.worms) assert.ok(match.worms[id].x > match.terrain.w / 2);
  for (const w of match.worms) {
    assert.equal(overlaps(match.terrain, w.x, w.y, w.r), false);
    assert.equal(overlaps(match.terrain, w.x, w.y + 2, w.r), true);
    assert.ok(w.y < match.waterY - 20);
  }
  const names = new Set(match.worms.map(w => w.name));
  assert.equal(names.size, 6);
  const again = createMatch({ seed: 3, map: { recipe: 'archipelago', seed: 3 }, teams: [{ size: 3 }, { size: 3 }] });
  assert.deepEqual(again.worms.map(w => [w.x, w.y, w.name]), match.worms.map(w => [w.x, w.y, w.name]));
});

test('a turn goes ready, aiming, action and settles into the other team', () => {
  const match = arena();
  assert.equal(match.turn.phase, 'ready');
  const first = match.turn.worm;
  ready(match);
  run(match, 20, hold({ charge: true }));
  assert.equal(match.turn.charging, true);
  assert.ok(match.turn.charge > 0.15 && match.turn.charge < 0.35);
  step(match, neutralInput());
  assert.equal(match.turn.phase, 'action');
  assert.equal(match.projectiles.length, 1);
  assert.ok(match.events.some(e => e.type === 'fire'));
  until(match, m => m.turn.number === 2);
  assert.equal(match.turn.team, 1);
  assert.notEqual(match.turn.worm, first);
  assert.equal(match.turn.phase, 'ready');
  assert.equal(match.teams[0].stats.shots, 1);
});

test('holding fire to full power releases the shot by itself', () => {
  const match = ready(arena());
  run(match, 120, hold({ charge: true }));
  assert.equal(match.turn.phase, 'action');
  const p = match.projectiles[0] ?? { vx: 0, vy: 0 };
  assert.ok(Math.hypot(p.vx, p.vy) > 400 || match.events.some(e => e.type === 'explosion'));
});

test('aiming moves with the arrow keys within the allowed arc', () => {
  const match = ready(arena());
  const w = match.worms[match.turn.worm];
  const start = w.aim;
  run(match, 30, hold({ up: true }));
  assert.ok(w.aim > start + 30);
  run(match, 600, hold({ up: true }));
  assert.equal(w.aim, 90);
  run(match, 600, hold({ down: true }));
  assert.equal(w.aim, -90);
  step(match, hold({ aim: 33 }));
  assert.equal(w.aim, 33);
});

test('the timer ends a turn that never attacks, and skipping ends it at once', () => {
  const match = ready(arena());
  match.turn.timer = 0.05;
  run(match, 10);
  assert.equal(match.turn.phase, 'settling');
  until(match, m => m.turn.team === 1);
  ready(match);
  step(match, hold({ skip: true }));
  assert.equal(match.turn.phase, 'settling');
});

test('after attacking the shooter can retreat but cannot attack again; others ignore the controls', () => {
  const match = ready(arena());
  const shooter = match.worms[match.turn.worm];
  const bystander = match.worms[1];
  run(match, 20, hold({ charge: true }));
  step(match, neutralInput());
  const x0 = shooter.x;
  const y0 = bystander.x;
  run(match, 30, hold({ left: true, charge: true }));
  assert.ok(shooter.x < x0 - 20, 'shooter retreats');
  assert.equal(bystander.x, y0, 'bystander does not move');
  assert.equal(match.projectiles.filter(p => p.type === 'rocket').length <= 1, true);
  until(match, m => m.turn.number === 2);
  assert.equal(match.turn.team, 1);
});

test('a worm is not controllable once its retreat time is over', () => {
  const match = ready(arena());
  const shooter = match.worms[match.turn.worm];
  run(match, 20, hold({ charge: true }));
  step(match, neutralInput());
  until(match, m => m.turn.phase === 'settling');
  const x = shooter.x;
  run(match, 10, hold({ left: true }));
  assert.ok(Math.abs(shooter.x - x) < 2);
});

test('blasts hurt by distance, shove outwards, carve the ground and credit the shooter', () => {
  const match = arena();
  const [a, b] = match.worms;
  place(match, a, 400);
  place(match, b, 460);
  const x = 430;
  const y = a.y;
  explode(match, x, y, { radius: 56, damage: 50, push: 330 }, { team: 0, worm: a.id });
  assert.ok(a.hp < 100 && b.hp < 100);
  assert.ok(Math.abs(a.hp - b.hp) <= 2, 'equal distance, equal damage');
  assert.ok(a.vx < 0 && b.vx > 0, 'pushed away from the blast');
  assert.equal(solidAt(match.terrain, x, y + 40), false);
  assert.equal(match.teams[0].stats.dealt >= 100 - b.hp, true);
  const far = arena();
  place(far, far.worms[0], 300);
  explode(far, 300 + 70, far.worms[0].y, { radius: 56, damage: 50, push: 330 });
  assert.equal(far.worms[0].hp, 100, 'out of reach');
});

test('friendly fire is on and kills are credited to the right team', () => {
  const match = arena({ teams: [{ size: 2 }, { size: 1 }] });
  const [a1, a2, e] = match.worms;
  place(match, a1, 300);
  place(match, a2, 330);
  place(match, e, 800);
  e.lastHit = null;
  explode(match, 315, a1.y, { radius: 60, damage: 200, push: 200 }, { team: 0, worm: a1.id });
  assert.equal(a1.alive, false);
  assert.equal(a2.alive, false);
  assert.equal(match.teams[0].stats.kills, 0, 'self-inflicted losses are not kills');
  const second = arena();
  const [p, q] = second.worms;
  hurt(second, q, 10, { team: 0, worm: p.id });
  q.x = 1190;
  q.y = 760;
  q.grounded = false;
  run(second, 30);
  assert.equal(q.alive, false);
  assert.equal(second.teams[0].stats.kills, 1);
  assert.equal(second.teams[0].stats.splashed, 1);
});

test('the last team standing wins, and losing everyone at once is a draw', () => {
  const match = ready(arena());
  kill(match, match.worms[1], 'blast');
  until(match, m => m.result);
  assert.deepEqual({ winner: match.result.winner, reason: match.result.reason }, { winner: 0, reason: 'last-team' });
  assert.equal(match.turn.phase, 'result');
  const draw = ready(arena());
  for (const w of draw.worms) kill(draw, w, 'blast');
  until(draw, m => m.result);
  assert.equal(draw.result.winner, null);
});

test('wind stays fixed within a turn, changes between turns and respects the world limit', () => {
  const match = createMatch({ seed: 9, map: { recipe: 'island', seed: 2 }, world: { windMax: 4 }, crates: null });
  const winds = new Set();
  for (let turn = 0; turn < 12; turn++) {
    const wind = match.wind;
    winds.add(wind);
    assert.ok(Math.abs(wind) <= 4);
    run(match, 70);
    assert.equal(match.wind, wind);
    step(match, hold({ skip: true }));
    until(match, m => m.turn.phase === 'ready' && m.turn.number === turn + 2);
  }
  assert.ok(winds.size > 3);
  const calm = createMatch({ seed: 9, map: { recipe: 'island', seed: 2 }, world: { windFixed: 2 }, crates: null });
  assert.equal(calm.wind, 2);
});

test('sudden death raises the sea once the round limit has passed', () => {
  const match = arena({ world: { suddenDeath: 1, rise: 20 } });
  const before = match.waterY;
  for (let i = 0; i < 4; i++) {
    ready(match);
    step(match, hold({ skip: true }));
    until(match, m => m.turn.phase === 'ready' && m.turn.number === i + 2);
  }
  assert.ok(match.waterY < before);
  assert.ok(match.events.some(e => e.type === 'waterRise') || match.waterY < before);
});

test('a match is fully repeatable from its seed and inputs', () => {
  const play = () => {
    const match = arena();
    ready(match);
    run(match, 25, hold({ charge: true }));
    step(match, neutralInput());
    until(match, m => m.turn.number === 2);
    return JSON.stringify([match.worms.map(w => [w.x, w.y, w.hp]), match.waterY, match.wind]);
  };
  assert.equal(play(), play());
});

test('crates parachute down, heal or restock whoever touches them', () => {
  const match = ready(arena());
  const w = match.worms[0];
  place(match, w, 500);
  w.hp = 50;
  const crate = addObject(match, { type: 'crate', x: 500, y: w.y, kind: 'health', amount: 30 });
  run(match, 2);
  assert.equal(w.hp, 80);
  assert.equal(match.objects.includes(crate), false);
  const ammo = addObject(match, { type: 'crate', x: 500, y: w.y, kind: 'weapon', weapon: 'dynamite', amount: 2 });
  run(match, 2);
  assert.equal(match.teams[0].ammo.dynamite, 2);
  const falling = addObject(match, { type: 'crate', x: 800, y: -90, parachute: true, kind: 'health', amount: 30 });
  run(match, 60);
  assert.ok(falling.y > -90 && falling.y < 0, 'drifts down slowly');
  until(match, m => !falling.parachute, 60 * 20);
  assert.ok(falling.y > 400);
  void ammo;
});

test('barrels explode when blown up and set each other off', () => {
  const match = ready(arena());
  const a = addObject(match, { type: 'barrel', x: 600, y: 480 });
  const b = addObject(match, { type: 'barrel', x: 640, y: 480 });
  run(match, 30);
  explode(match, 600, 490, { radius: 40, damage: 40, push: 100, noCarve: true });
  until(match, m => m.objects.every(o => o.dead || !m.objects.includes(o)) || m.objects.length === 0, 60 * 5);
  assert.equal(match.objects.length, 0);
  assert.ok(match.events.filter(e => e.type === 'explosion' && e.kind === 'barrel').length >= 2);
  void a;
  void b;
});

test('a plain terrain with no land is rejected for spawning', () => {
  const t = createTerrain(400, 300);
  fillRect(t, 0, 280, 400, 300);
  assert.throws(() => createMatch({ map: { terrain: t, waterY: 250 } }), /no room/);
});

test('firing without ammo or outside the aiming phase does nothing', () => {
  const match = arena();
  assert.equal(fire(match, 1), false, 'not aiming yet');
  ready(match);
  match.teams[0].ammo.rocket = 0;
  assert.equal(fire(match, 1), false);
  step(match, hold({ select: 'dynamite' }));
  assert.equal(match.turn.weapon, 'rocket', 'cannot select a tool the team lacks');
});

test('every battlefield finds room for every wormling, even narrow peaks shared by four big teams', () => {
  const failures = [];
  for (const recipe of RECIPE_IDS) {
    for (let seed = 30; seed < 100; seed += recipe === 'peaks' ? 1 : 9) {
      for (const [teams, size] of [[4, 4], [3, 4], [4, 3]]) {
        try {
          const match = createMatch({ seed, map: { recipe, seed }, teams: Array.from({ length: teams }, () => ({ size })) });
          assert.equal(match.worms.length, teams * size);
        } catch (error) {
          failures.push(`${recipe} seed ${seed} ${teams}x${size}: ${error.message}`);
        }
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('a plank laid over wormlings lifts them onto it instead of burying them', () => {
  const match = arena({ teams: [{ size: 2, controller: 'human', arsenal: { plank: 5, rocket: Infinity } }, { size: 1 }] });
  run(match, 70);
  const mine = match.worms.filter(w => w.team === 0);
  mine.forEach(w => { w.x = w.px = 400; w.y = w.py = 490; });
  const mover = match.worms[match.turn.worm];
  match.turn.weapon = 'plank';
  mover.aim = 0;
  assert.ok(fire(match, 1, { x: 400, y: 488 }));
  assert.equal(mine.every(w => overlaps(match.terrain, w.x, w.y, w.r)), false, 'nobody is left inside the plank');
  match.turn.phase = 'aiming';
  for (let i = 0; i < 120; i++) {
    match.turn.timer = 30;
    run(match, 1, hold({ right: true }));
  }
  assert.ok(mover.x > 450, `the wormling can walk away (x=${Math.round(mover.x)})`);
});

test('a wormling found inside terrain is lifted out whatever put it there', () => {
  const match = arena();
  run(match, 70);
  const w = match.worms[0];
  w.x = w.px = 500;
  w.y = w.py = 520;
  assert.ok(overlaps(match.terrain, w.x, w.y, w.r));
  run(match, 10);
  assert.equal(overlaps(match.terrain, w.x, w.y, w.r), false);
  assert.ok(w.y < 500);
});
