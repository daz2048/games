const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../worms-0.1/core.js');

function advance(game, count, input) {
  for (let i = 0; i < count; i++) core.step(game, input);
}

test('spawns both teams safely and terrain blasts carve only the blast area', () => {
  const game = core.createGame('local');
  assert.deepEqual(game.characters.map(c => c.team), [0, 0, 1, 1]);
  const c = game.characters[0];
  assert.equal(core.solid(game.terrain, c.x, c.y), false);
  assert.equal(core.solid(game.terrain, c.x, c.y + 20), true);
  core.carve(game.terrain, c.x, c.y + 20, 10);
  assert.equal(core.solid(game.terrain, c.x, c.y + 20), false);
  assert.equal(core.solid(game.terrain, c.x + 30, c.y + 40), true);
});

test('characters walk, jump, and are eliminated in water', () => {
  const game = core.createGame('local');
  advance(game, 20);
  const c = game.characters[0];
  const x = c.x;
  advance(game, 30, { right: true });
  assert.ok(c.x > x + 20);
  core.step(game, { jump: true });
  assert.ok(c.vy < 0);
  c.y = core.WATER;
  core.step(game);
  assert.equal(c.alive, false);
  assert.equal(game.phase, 'settling');
});

test('launcher collides with terrain and grenade explodes after its fuse', () => {
  const game = core.createGame('local');
  const rocket = { x: 100, y: 200, vx: 0, vy: 100, age: 0, weapon: 'launcher', owner: 0 };
  let result;
  for (let i = 0; i < 180 && !result; i++) result = core.projectileStep(game, rocket, core.DT);
  assert.equal(result, 'explode');
  const grenade = { x: 400, y: 100, vx: 0, vy: 0, age: 2.49, fuse: 2.5, weapon: 'grenade', owner: 0 };
  assert.equal(core.projectileStep(game, grenade, core.DT), 'explode');
});

test('a blast damages and pushes characters once and can produce a draw', () => {
  const game = core.createGame('local');
  for (const c of game.characters) {
    c.x = 480; c.y = 250; c.health = 20;
  }
  core.explode(game, 480, 250);
  assert.ok(game.characters.every(c => c.health === 0 && c.vy < 0));
  assert.deepEqual(game.events.filter(e => e.type === 'damage').map(e => e.damage), [20, 20, 20, 20]);
  assert.equal(game.terrainVersion, 1);
  game.phase = 'settling';
  advance(game, 40);
  assert.equal(game.phase, 'result');
  assert.equal(game.result, 'draw');
});

test('timeouts resolve, alternate teams and skip eliminated characters', () => {
  const game = core.createGame('local');
  advance(game, 60);
  game.timer = 0.001;
  core.step(game);
  assert.equal(game.phase, 'settling');
  advance(game, 120);
  assert.equal(game.active, 2);
  game.characters[1].alive = false;
  core.endTurn(game);
  advance(game, 120);
  assert.equal(game.active, 0);
  assert.ok(game.timer > 40 && game.timer <= 45);
});

test('computer finds a legal shot and cannot stall when no shot exists', () => {
  const game = core.createGame('computer');
  game.team = 1;
  game.active = 2;
  const shot = core.chooseShot(game);
  assert.ok(shot && shot.power >= 0 && shot.power <= 1);
  advance(game, 61);
  assert.equal(game.phase, 'projectile');
  advance(game, 900);
  assert.ok(game.phase === 'active' || game.phase === 'result');

  const blocked = core.createGame('computer');
  blocked.team = 1;
  blocked.active = 2;
  blocked.terrain.fill(1);
  advance(blocked, 61);
  assert.notEqual(blocked.phase, 'active');
});

test('reachable long-range shots can finish a complete match', () => {
  const game = core.createGame('local');
  let shots = 0;
  for (let frame = 0; frame < 10000 && game.phase !== 'result'; frame++) {
    if (game.phase === 'active') {
      const shot = core.chooseShot(game);
      assert.ok(shot, 'expected a reachable target');
      game.characters[game.active].facing = shot.facing;
      game.angle = shot.angle;
      core.fire(game, shot.power);
      shots++;
    }
    core.step(game);
  }
  assert.equal(game.phase, 'result');
  assert.ok(shots > 0);
});

test('Twin Cliffs has ledges, cover and a water gap without blocking opening shots', () => {
  const game = core.createGame('local', 'cliffs');
  const [perch, bowl] = game.characters;
  assert.ok(bowl.y - perch.y > 60);
  assert.ok(core.solid(game.terrain, 150, 350));
  assert.equal(core.solid(game.terrain, 150, 460), false);
  assert.equal(core.solid(game.terrain, 480, core.WATER - 1), false);
  for (const c of game.characters) {
    game.active = c.id;
    assert.equal(core.solid(game.terrain, c.x, c.y), false);
    assert.ok(core.chooseShot(game)?.score > 0.25, `No viable opening shot for ${c.id}`);
  }
});

test('the computer can finish a Twin Cliffs match', t => {
  t.mock.method(Math, 'random', () => 0.5);
  const game = core.createGame('computer', 'cliffs');
  let cpuFired = false;
  for (let frame = 0; frame < 10000 && game.phase !== 'result'; frame++) {
    if (game.phase === 'active' && game.team === 0) {
      const shot = core.chooseShot(game);
      if (shot) {
        game.characters[game.active].facing = shot.facing;
        game.angle = shot.angle;
        core.fire(game, shot.power);
      } else core.endTurn(game);
    }
    core.step(game);
    if (game.team === 1 && game.phase === 'projectile') cpuFired = true;
  }
  assert.equal(cpuFired, true);
  assert.equal(game.phase, 'result');
});
