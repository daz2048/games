import assert from 'node:assert/strict';
import test from 'node:test';
import { canRun, createAI, planShot, roughen, DIFFICULTIES, evaluateBlast } from '../sim/ai.js';
import { createRng } from '../sim/rng.js';
import { RECIPE_IDS } from '../sim/mapgen.js';
import { createMatch, step } from '../sim/match.js';
import { simulateShot } from '../sim/ordnance.js';
import { ARSENALS, WEAPONS } from '../sim/weapons.js';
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

function duel(distance, { arsenal = ARSENALS.everything, enemyArsenal = ARSENALS.classic } = {}) {
  const match = arena({ teams: [{ size: 1, controller: 'cpu', arsenal }, { size: 1, controller: 'cpu', arsenal: enemyArsenal }] });
  run(match, 70);
  const shooter = match.worms[match.turn.worm];
  const enemy = match.worms[1 - match.turn.worm];
  shooter.x = shooter.px = 600;
  shooter.y = shooter.py = 490;
  enemy.x = enemy.px = 600 + distance;
  enemy.y = enemy.py = 490;
  return { match, shooter, enemy };
}

const toolsPlanned = (match, shooter, difficulty) => new Set(planShot(match, shooter, DIFFICULTIES[difficulty], createRng(5)).options.map(o => o.weapon));

test('planning leaves the match exactly as it was', () => {
  const { match, shooter } = duel(300);
  const before = JSON.stringify([match.events.length, match.projectiles.length, match.time, match.worms.map(w => [w.x, w.y, w.hp])]);
  planShot(match, shooter, DIFFICULTIES.hard, createRng(5));
  assert.equal(JSON.stringify([match.events.length, match.projectiles.length, match.time, match.worms.map(w => [w.x, w.y, w.hp])]), before);
});

test('harder computers know more tools, and only the tools they carry', () => {
  const { match, shooter } = duel(300);
  const easy = toolsPlanned(match, shooter, 'easy');
  const normal = toolsPlanned(match, shooter, 'normal');
  const hard = toolsPlanned(match, shooter, 'hard');
  for (const tool of ['cluster', 'bison', 'dynamite', 'airstrike', 'seeker']) assert.ok(!easy.has(tool), `easy must not use ${tool}`);
  assert.ok(normal.has('cluster') && normal.has('bison') && !normal.has('airstrike') && !normal.has('seeker'));
  assert.ok(hard.has('airstrike') && hard.has('seeker') && hard.has('cluster') && hard.has('bison'));
  const bare = duel(300, { arsenal: ARSENALS.classic });
  assert.deepEqual([...toolsPlanned(bare.match, bare.shooter, 'hard')].filter(t => !['rocket', 'grenade', 'shotgun'].includes(t)), []);
});

test('a keg or a punch is planned only for an enemy next to the shooter', () => {
  const far = duel(300);
  assert.ok(!toolsPlanned(far.match, far.shooter, 'hard').has('dynamite'));
  const close = duel(30);
  const planned = planShot(close.match, close.shooter, DIFFICULTIES.hard, createRng(5)).options;
  const keg = planned.find(o => o.weapon === 'dynamite');
  assert.ok(keg && keg.score > 30 && Math.abs(keg.flee) === 1, 'a keg with an escape route');
  assert.ok(planned.some(o => o.weapon === 'haymaker'));
});

test('running room ends at the edge of the island', () => {
  const { match, shooter } = duel(300);
  shooter.x = 150;
  assert.equal(canRun(match, shooter, 1, 150), true);
  assert.equal(canRun(match, shooter, -1, 150), false, 'the sea is 50 units away');
  shooter.x = 1080;
  assert.equal(canRun(match, shooter, 1, 150), false);
});

test('after dropping a keg the computer runs clear of the blast and the enemy takes it', () => {
  const { match, shooter, enemy } = duel(34, { arsenal: { dynamite: 1 } });
  const ai = createAI({ difficulty: 'normal', seed: 4 });
  let ticks = 0;
  while (match.result === null && ticks < 60 * 14 && !(match.turn.team !== shooter.team && ticks > 60)) {
    step(match, ai.input(match, 1 / 60));
    ticks++;
  }
  assert.equal(match.teams[shooter.team].stats.shots, 1, 'the keg was dropped');
  assert.ok(Math.abs(shooter.x - 600) > 90, `ran ${Math.abs(shooter.x - 600)} units`);
  assert.equal(shooter.hp, shooter.maxHp, 'the shooter is unharmed');
  assert.ok(enemy.hp < enemy.maxHp, 'the enemy is hurt');
});

test('computers with every tool finish matches without stalling or hurting only themselves', () => {
  for (const seed of [1, 2, 3]) {
    const match = createMatch({ seed, map: { recipe: ['island', 'mesas', 'forge'][seed - 1], seed }, teams: [{ size: 3, controller: 'cpu', arsenal: ARSENALS.everything }, { size: 3, controller: 'cpu', arsenal: ARSENALS.everything }] });
    const ais = ['hard', 'normal'].map((difficulty, i) => createAI({ difficulty, seed: seed * 5 + i }));
    let ticks = 0;
    while (!match.result && ticks < 60 * 60 * 25) {
      step(match, ais[match.turn.team].input(match, 1 / 60));
      ticks++;
    }
    assert.ok(match.result, `seed ${seed}: no result`);
    const used = match.teams.flatMap(t => Object.entries(t.ammo).filter(([id, n]) => Number.isFinite(n) && n < ARSENALS.everything[id]).map(([id]) => id));
    assert.ok(used.length >= 1, `seed ${seed}: nobody used a limited tool`);
  }
});

test('a computer with nothing to shoot never walks off its island', () => {
  const match = arena({
    teams: [{ size: 1, controller: 'cpu', arsenal: { rocket: 0 } }, { size: 1, controller: 'cpu', arsenal: { rocket: 0 } }],
    extra: t => { for (let y = 0; y < 800; y++) for (let x = 560; x < 700; x++) t.cells[y * t.w + x] = 0; },
  });
  run(match, 70);
  const shooter = match.worms[match.turn.worm];
  const enemy = match.worms[1 - match.turn.worm];
  shooter.x = shooter.px = 400;
  shooter.y = shooter.py = 490;
  enemy.x = enemy.px = 900;
  enemy.y = enemy.py = 490;
  const ai = createAI({ difficulty: 'normal', seed: 2 });
  const team = match.turn.team;
  let ticks = 0;
  while (match.turn.team === team && ticks < 60 * 50) {
    step(match, ai.input(match, 1 / 60));
    ticks++;
  }
  assert.ok(match.turn.team !== team, 'the turn ended');
  assert.equal(shooter.alive, true, 'the computer stayed out of the sea');
  assert.ok(shooter.x < 560, `stopped at the edge (x=${Math.round(shooter.x)})`);
});

test('a computer\'s aim error never asks for an angle or power the controls cannot reach', () => {
  const wild = { ...DIFFICULTIES.easy, angleError: 60, powerError: 0.9 };
  const rng = createRng(8);
  for (let i = 0; i < 500; i++) {
    const plan = roughen({ weapon: 'rocket', facing: 1, angle: i % 2 ? 85 : -25, power: 0.9 }, wild, rng);
    assert.ok(plan.angle >= -90 && plan.angle <= 90, `angle ${plan.angle}`);
    assert.ok(plan.power >= 0.12 && plan.power <= 1, `power ${plan.power}`);
  }
});
