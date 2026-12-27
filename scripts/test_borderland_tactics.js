const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../heroes-of-mam/0.1/core.js');

const OUTPOST = [1, 1];
const CACHE_ROUTE = [[1, 2], [1, 3], [2, 3], [2, 4], [2, 5], [3, 5]];

function play(game, action) {
  const result = core.dispatch(game, action);
  assert.equal(result.ok, true, result.message);
  return result.message;
}

function move(game, x, y) {
  return play(game, { type: 'moveHero', x, y });
}

function travel(game, points) {
  for (const [x, y] of points) {
    if (game.moves === 0) play(game, { type: 'endDay' });
    move(game, x, y);
  }
}

function distance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}

function winBattle(game) {
  for (let turn = 0; game.phase === 'battle'; turn++) {
    assert.ok(turn < 30, 'The battle must finish with purposeful play');
    const { active, moves, targets } = core.battleOptions(game);
    if (targets.length === 0) {
      const guards = game.battle.stacks.filter(unit => unit.side === 'guard' && unit.hp > 0);
      const stepsToGuard = cell => Math.min(...guards.map(guard => distance(cell, guard)));
      const closest = moves.reduce((best, cell) =>
        stepsToGuard(cell) < stepsToGuard(best) ? cell : best, active);
      if (closest !== active) play(game, { type: 'moveStack', ...closest });
    }
    const inRange = core.battleOptions(game).targets.sort((a, b) => a.hp - b.hp)[0];
    play(game, inRange ? { type: 'attack', id: inRange.id } : { type: 'pass' });
  }
  assert.notEqual(game.phase, 'defeat');
}

test('blocked and nonadjacent travel cannot spend or bypass daily movement', () => {
  const game = core.createGame();
  const initialMoves = game.moves;
  for (const [x, y] of [[1, 0], [2, 2], [3, 1], [-1, 1]]) {
    assert.equal(core.dispatch(game, { type: 'moveHero', x, y }).ok, false);
  }
  assert.deepEqual([game.x, game.y, game.moves], [...OUTPOST, initialMoves]);

  travel(game, CACHE_ROUTE.slice(0, -1));
  const [x, y] = CACHE_ROUTE.at(-1);
  assert.match(core.dispatch(game, { type: 'moveHero', x, y }).message, /No moves left/);
  assert.deepEqual(core.mapOptions(game).moves, []);
  assert.equal(game.gold, 0);

  play(game, { type: 'endDay' });
  assert.equal(game.day, 2);
  move(game, x, y);
  assert.equal(game.moves, initialMoves - 1);
});

test('a visited cache cannot pay twice and recruits are only sold at the outpost', () => {
  const game = core.createGame();
  assert.equal(core.dispatch(game, { type: 'recruit', unit: 'wardens' }).ok, false);
  travel(game, CACHE_ROUTE);
  const gold = game.gold;
  assert.ok(gold > 0);
  assert.equal(core.dispatch(game, { type: 'recruit', unit: 'slingers' }).ok, false);
  travel(game, [...CACHE_ROUTE.slice(-2), ...CACHE_ROUTE.slice(0, -1).reverse(), OUTPOST]);
  assert.equal(game.gold, gold);

  const before = game.army.slingers;
  play(game, { type: 'recruit', unit: 'slingers' });
  assert.equal(game.army.slingers, before + 1);
  assert.equal(game.gold, gold - core.TYPES.slingers.cost);
});

test('hex movement cannot cross occupied cells even when the destination is in range', () => {
  const game = core.createGame();
  travel(game, [[2, 1], [3, 1], [4, 1]]);
  Object.assign(game.battle.stacks[0], { q: 0, r: 0 });
  Object.assign(game.battle.stacks[2], { q: 1, r: 0 });
  Object.assign(game.battle.stacks[1], { q: 0, r: 1 });
  for (const [q, r] of [[0, 1], [2, 0], [-1, 0]]) {
    assert.equal(core.dispatch(game, { type: 'moveStack', q, r }).ok, false);
  }
  assert.deepEqual(core.battleOptions(game).moves, []);
  assert.equal(game.battle.moved, false);
});

test('a stack can move then attack, and guards take repeatable legal turns', () => {
  const game = core.createGame();
  travel(game, [[2, 1], [3, 1], [4, 1]]);
  const { active } = core.battleOptions(game);
  const originalHP = active.hp;
  assert.equal(core.dispatch(game, { type: 'endDay' }).ok, false);
  assert.equal(core.dispatch(game, { type: 'attack', id: 'guard-wardens' }).ok, false);

  play(game, { type: 'moveStack', q: 3, r: 1 });
  const replay = structuredClone(game);
  const message = play(game, { type: 'pass' });
  assert.match(message, /Guard wardens advanced.*hit/);
  assert.ok(active.hp < originalHP);
  assert.equal(play(replay, { type: 'pass' }), message);
  assert.deepEqual(replay, game);

  assert.equal(core.battleOptions(game).active.id, 'hero-slingers');
  play(game, { type: 'moveStack', q: 2, r: 3 });
  assert.equal(core.dispatch(game, { type: 'moveStack', q: 3, r: 3 }).ok, false);
  const guard = core.battleOptions(game).targets.find(unit => unit.id === 'guard-wardens');
  const guardHP = guard.hp;
  play(game, { type: 'attack', id: guard.id });
  assert.ok(guard.hp < guardHP);
  assert.notEqual(core.battleOptions(game).active.id, 'hero-slingers');
});

test('attack forecasts match battle resolution for casualties and lethal hits', () => {
  const game = core.createGame();
  travel(game, [[2, 1], [3, 1], [4, 1]]);
  const guard = game.battle.stacks.find(unit => unit.id === 'guard-wardens');
  Object.assign(guard, { q: 2, r: 1 });
  const { active } = core.battleOptions(game);
  assert.deepEqual(core.attackOutcome(active, guard), { damage: 14, losses: 2, remainingHP: 4 });
  assert.equal(guard.hp, 18, 'Previewing an attack must not apply it');
  assert.match(play(game, { type: 'attack', id: guard.id }), /for 14 \(2 lost\)/);
  assert.equal(guard.hp, 4);

  const slingers = core.battleOptions(game).active;
  assert.deepEqual(core.attackOutcome(slingers, guard), { damage: 4, losses: 1, remainingHP: 0 });
  assert.match(play(game, { type: 'attack', id: guard.id }), /for 4 \(1 lost\)/);
  assert.equal(guard.hp, 0);
});

test('an injured unit is not counted as a casualty until it is defeated', () => {
  const single = { type: 'wardens', hp: 6 };
  assert.deepEqual(core.attackOutcome(single, single), { damage: 2, losses: 0, remainingHP: 4 });
});

test('turn order rotates and skips defeated stacks while the recap keeps earlier enemy moves', () => {
  const game = core.createGame();
  travel(game, [[2, 1], [3, 1], [4, 1]]);
  const turnIds = () => core.battleTurnOrder(game.battle).map(unit => unit.id);
  assert.deepEqual(turnIds(), ['hero-wardens', 'guard-wardens', 'hero-slingers', 'guard-slingers']);

  play(game, { type: 'moveStack', q: 3, r: 1 });
  play(game, { type: 'pass' });
  assert.deepEqual(turnIds(), ['hero-slingers', 'guard-slingers', 'hero-wardens', 'guard-wardens']);
  assert.deepEqual(game.battleRecap.entries.slice(-2), [
    'Guard wardens advanced.',
    'Guard wardens hit wardens for 6 (1 lost).',
  ]);
  const previous = game.battleRecap.entries.slice();
  assert.equal(core.dispatch(game, { type: 'attack', id: 'guard-slingers' }).ok, false);
  assert.deepEqual(game.battleRecap.entries, previous);

  play(game, { type: 'moveStack', q: 2, r: 3 });
  assert.deepEqual(game.battleRecap.entries.slice(0, -1), previous);
  play(game, { type: 'attack', id: 'guard-slingers' });
  assert.deepEqual(turnIds(), ['hero-wardens', 'guard-wardens', 'hero-slingers']);
  assert.equal(game.battleRecap.entries.at(-1), 'slingers hit Guard slingers for 8 (2 lost).');
});

test('a resolved battle recap stays on the map until a new encounter', () => {
  const game = core.createGame();
  travel(game, [[2, 1], [3, 1], [4, 1]]);
  winBattle(game);
  assert.equal(game.phase, 'map');
  const outcome = 'The guard post is clear. Your surviving army returns to the map.';
  assert.equal(game.battleRecap.entries.at(-1), outcome);
  assert.equal(game.battleRecap.entries.filter(entry => entry === outcome).length, 1);
  const entries = game.battleRecap.entries.slice();
  travel(game, [[5, 1], [6, 1]]);
  assert.deepEqual(game.battleRecap.entries, entries);
  travel(game, [[7, 1]]);
  assert.deepEqual(game.battleRecap, { tile: 'T', entries: ['Watchtower: the guards stand in your way.'] });
});

test('the direct and supply routes both win, but supplies preserve more units', () => {
  const direct = core.createGame();
  const startingWardens = direct.army.wardens;
  travel(direct, [[2, 1], [3, 1], [4, 1]]);
  winBattle(direct);
  assert.equal(direct.phase, 'map');
  assert.deepEqual([direct.x, direct.y], [4, 1]);
  assert.ok(direct.army.wardens < startingWardens);
  travel(direct, [[3, 1], [4, 1]]);
  assert.equal(direct.phase, 'map');

  travel(direct, [[5, 1], [6, 1], [7, 1]]);
  assert.equal(core.stackCount(core.battleOptions(direct).active), direct.army.wardens);
  winBattle(direct);
  assert.equal(direct.phase, 'victory');

  const supplied = core.createGame();
  travel(supplied, [...CACHE_ROUTE, ...CACHE_ROUTE.slice(0, -1).reverse(), OUTPOST]);
  for (const unit of ['wardens', 'wardens', 'wardens', 'slingers', 'slingers']) {
    play(supplied, { type: 'recruit', unit });
  }
  travel(supplied, [...CACHE_ROUTE, [4, 5], [5, 5], [6, 5], [6, 4], [6, 3], [7, 3], [7, 2], [7, 1]]);
  winBattle(supplied);
  assert.equal(supplied.phase, 'victory');
  assert.ok(supplied.day > direct.day);
  assert.ok(!supplied.cleared.has('G'));
  assert.ok(supplied.army.wardens + supplied.army.slingers > direct.army.wardens + direct.army.slingers);
});

test('losing the army ends the scenario and a new expedition starts clean', () => {
  const game = core.createGame();
  travel(game, [[2, 1], [3, 1], [4, 1]]);
  let turns = 0;
  while (game.phase === 'battle' && turns++ < 30) play(game, { type: 'pass' });
  assert.equal(game.phase, 'defeat');
  assert.deepEqual(game.army, { wardens: 0, slingers: 0 });
  assert.equal(game.cleared.has('G'), false);
  assert.equal(core.dispatch(game, { type: 'endDay' }).ok, false);
  assert.equal(game.battleRecap.entries.length, 12);
  assert.equal(game.battleRecap.entries.at(-1), 'Your army was defeated.');

  const restarted = core.createGame();
  assert.equal(restarted.phase, 'map');
  assert.equal(restarted.battleRecap, null);
  assert.deepEqual([restarted.x, restarted.y], OUTPOST);
  travel(restarted, [[2, 1], [3, 1], [4, 1]]);
  assert.equal(restarted.phase, 'battle');
});
