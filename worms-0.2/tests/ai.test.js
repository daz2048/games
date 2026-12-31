import assert from 'node:assert/strict';
import test from 'node:test';
import { createAI, planShot, DIFFICULTIES, evaluateBlast } from '../sim/ai.js';
import { createRng } from '../sim/rng.js';
import { RECIPE_IDS } from '../sim/mapgen.js';
import { createMatch, step } from '../sim/match.js';
import { simulateShot } from '../sim/ordnance.js';
import { WEAPONS } from '../sim/weapons.js';
import { arena, run } from './helpers.js';

function play(recipe, seed, levels, size = 3, minutes = 25) {
  const match = createMatch({ seed, map: { recipe, seed }, teams: levels.map(() => ({ size, controller: 'cpu' })) });
  const ais = levels.map((difficulty, i) => createAI({ difficulty, seed: seed * 7 + i }));
  let ticks = 0;
  while (!match.result && ticks < 60 * 60 * minutes) {
    step(match, ais[match.turn.team].input(match, 1 / 60));
    ticks++;
  }
  return { match, ticks };
}

test('blast scoring rewards enemy damage and punishes hurting the team', () => {
  const match = arena({ teams: [{ size: 2 }, { size: 1 }] });
  const [a, b, enemy] = match.worms;
  a.x = 300; a.y = 490; b.x = 900; b.y = 490; enemy.x = 600; enemy.y = 490;
  const blast = WEAPONS.rocket.blast;
  assert.ok(evaluateBlast(match, 600, 490, blast, a) > 40);
  assert.ok(evaluateBlast(match, 300, 490, blast, a) < -50);
  assert.ok(evaluateBlast(match, 900, 490, blast, a) < -20);
  assert.equal(evaluateBlast(match, 100, 200, blast, a), 0);
});

test('planning finds a shot that really lands on a distant enemy', () => {
  const match = arena();
  run(match, 70);
  const shooter = match.worms[match.turn.worm];
  const enemy = match.worms[1 - match.turn.worm];
  shooter.x = 300;
  shooter.y = 490;
  enemy.x = 650;
  enemy.y = 490;
  const plan = planShot(match, shooter, DIFFICULTIES.hard, createRng(3));
  assert.ok(plan.best, 'a shot exists');
  assert.ok(plan.best.score > 20);
  const result = simulateShot(match, shooter, plan.best.weapon, plan.best);
  assert.ok(Math.hypot(result.x - enemy.x, result.y - enemy.y) < WEAPONS[plan.best.weapon]?.blast.radius ?? 60);
});

test('with no enemy in range or reach the planner offers nothing instead of hurting itself', () => {
  const match = arena();
  match.terrain.cells.fill(1);
  const plan = planShot(match, match.worms[0], DIFFICULTIES.normal, createRng(1));
  assert.equal(plan.best, null);
});

test('computer players finish whole matches on every battlefield without stalling', () => {
  for (const recipe of RECIPE_IDS) {
    const { match, ticks } = play(recipe, 2, ['normal', 'normal']);
    assert.ok(match.result, `${recipe}: no result after ${ticks / 3600} minutes`);
    assert.ok(match.turn.number < 140, `${recipe}: ${match.turn.number} turns`);
  }
});

test('the same seed and difficulties always play the same match', () => {
  const a = play('archipelago', 5, ['hard', 'normal']);
  const b = play('archipelago', 5, ['hard', 'normal']);
  assert.equal(a.ticks, b.ticks);
  assert.deepEqual(a.match.result, b.match.result);
  assert.deepEqual(a.match.worms.map(w => [w.x, w.y, w.hp]), b.match.worms.map(w => [w.x, w.y, w.hp]));
});

test('harder computers win more often, whichever side they play', () => {
  let hardWins = 0;
  let games = 0;
  for (const seed of [1, 2, 3]) {
    for (const hardFirst of [true, false]) {
      const levels = hardFirst ? ['hard', 'easy'] : ['easy', 'hard'];
      const { match } = play('island', seed, levels);
      games++;
      if (match.result && match.result.winner === levels.indexOf('hard')) hardWins++;
    }
  }
  assert.ok(hardWins >= 5, `hard won ${hardWins} of ${games}`);
});

test('three-team free-for-alls also reach a result', () => {
  const { match } = play('archipelago', 4, ['normal', 'normal', 'normal'], 2, 30);
  assert.ok(match.result);
});
