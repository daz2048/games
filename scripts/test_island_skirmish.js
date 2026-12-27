const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../worms-0.1/core.js');
const terrainArt = require('../worms-0.1/terrain-art.js');
const camera = require('../worms-0.1/camera.js');

function advance(game, count, input) {
  for (let i = 0; i < count; i++) core.step(game, input);
}

test('terrain art follows the mask, including carved holes and waterline', () => {
  const width = 12;
  const height = 12;
  const waterline = 10;
  const mask = new Uint8Array(width * height).fill(1);
  const pixels = new Uint8ClampedArray(width * height * 4);
  terrainArt.paint(mask, width, height, waterline, pixels);
  const surface = pixels.slice(0, 3);
  assert.notDeepEqual(surface, pixels.slice(width * 5 * 4, width * 5 * 4 + 3));
  assert.equal(pixels[(waterline * width) * 4 + 3], 0);
  mask[5 * width + 5] = 0;
  terrainArt.paint(mask, width, height, waterline, pixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      assert.equal(pixels[(y * width + x) * 4 + 3], y < waterline && mask[y * width + x] ? 255 : 0);
    }
  }
  assert.equal(mask[5 * width + 5], 0);
});

test('follow camera keeps fast subjects in view and stays inside the battlefield', () => {
  const view = { x: 0, y: 0, zoom: 1 };
  for (let i = 0; i < 60; i++) camera.follow(view, { x: 125, y: 320 }, core.WIDTH, core.HEIGHT, core.DT, 1.6);
  assert.ok(view.zoom > 1.5);
  for (const subject of [{ x: 940, y: -100 }, { x: 10, y: 490 }]) {
    camera.follow(view, subject, core.WIDTH, core.HEIGHT, core.DT, 1.4);
    const width = core.WIDTH / view.zoom;
    const height = core.HEIGHT / view.zoom;
    assert.ok(view.x >= 0 && view.x + width <= core.WIDTH + 1e-9);
    assert.ok(view.y >= 0 && view.y + height <= core.HEIGHT + 1e-9);
    assert.ok(subject.x >= view.x && subject.x <= view.x + width);
    const visibleY = Math.max(0, Math.min(core.HEIGHT, subject.y));
    assert.ok(visibleY >= view.y && visibleY <= view.y + height);
  }
});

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

test('wind curves launcher shots in either direction but does not affect grenades', () => {
  const game = core.createGame('local');
  game.terrain.fill(0);
  game.characters.forEach(c => { c.alive = false; });
  const travel = (weapon, wind) => {
    game.wind = wind;
    const projectile = { x: 480, y: 100, vx: 0, vy: 0, age: 0, fuse: 2.5, weapon, owner: 0 };
    for (let i = 0; i < 30; i++) assert.equal(core.projectileStep(game, projectile, core.DT), null);
    return projectile;
  };
  const left = travel('launcher', -3);
  const calm = travel('launcher', 0);
  const right = travel('launcher', 3);
  assert.ok(left.x < calm.x && calm.x < right.x);
  assert.ok(left.vx < 0 && right.vx > 0);
  assert.equal(travel('grenade', -3).x, travel('grenade', 3).x);
});

test('wind remains stable during a shot and is rerolled for the next turn', t => {
  let roll = 0;
  t.mock.method(Math, 'random', () => roll);
  const game = core.createGame('local');
  assert.equal(game.wind, -3);
  core.fire(game, 0.5);
  advance(game, 10);
  assert.equal(game.wind, -3);
  roll = 0.999;
  core.finishResolution(game);
  assert.equal(game.wind, 3);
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

test('computer accounts for wind when choosing a launcher shot', () => {
  const game = core.createGame('computer');
  game.team = 1;
  game.active = 2;
  const choices = [];
  for (const wind of [-3, 3]) {
    game.wind = wind;
    const shot = core.chooseShot(game);
    assert.ok(shot && !shot.weapon);
    choices.push([shot.facing, shot.angle, shot.power]);
    const projectile = core.newProjectile(
      { ...game.characters[game.active], facing: shot.facing }, 'launcher', shot.angle, shot.power);
    let outcome;
    for (let i = 0; i < 480 && !outcome; i++) outcome = core.projectileStep(game, projectile, core.DT);
    assert.equal(outcome, 'explode');
    assert.ok(game.characters.some(c => c.team === 0 && Math.hypot(c.x - projectile.x, c.y - projectile.y) < 30));
  }
  assert.notDeepEqual(choices[0], choices[1]);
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
      game.weapon = shot.weapon || 'launcher';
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
        game.weapon = shot.weapon || 'launcher';
        core.fire(game, shot.power);
      } else core.endTurn(game);
    }
    core.step(game);
    if (game.team === 1 && game.phase === 'projectile') cpuFired = true;
  }
  assert.equal(cpuFired, true);
  assert.equal(game.phase, 'result');
});

test('shotgun damages the first character without carving terrain and ends the turn', () => {
  const game = core.createGame('local');
  game.terrain.fill(0);
  const [shooter, teammate, enemy] = game.characters;
  shooter.x = 100; shooter.y = 200;
  teammate.x = 150; teammate.y = 195;
  enemy.x = 200; enemy.y = 191;
  game.angle = 5;
  game.weapon = 'shotgun';
  assert.equal(core.fire(game, 0), true);
  assert.equal(teammate.health, 65);
  assert.equal(enemy.health, 100);
  assert.ok(teammate.vx > 0);
  assert.equal(game.terrainVersion, 0);
  assert.equal(game.phase, 'settling');
  assert.equal(core.fire(game, 1), false);
  assert.equal(game.events.filter(event => event.type === 'shotgun').length, 1);
});

test('terrain and maximum range stop the shotgun', () => {
  for (const blocked of [true, false]) {
    const game = core.createGame('local');
    game.terrain.fill(0);
    game.characters[0].x = 100; game.characters[0].y = 200;
    game.characters[1].alive = false;
    game.characters[2].x = blocked ? 200 : 350;
    game.characters[2].y = blocked ? 191 : 178;
    if (blocked) {
      for (let y = 175; y <= 210; y++) game.terrain[y * core.WIDTH + 150] = 1;
    }
    game.weapon = 'shotgun';
    game.angle = 5;
    core.fire(game, 1);
    assert.equal(game.characters[2].health, 100);
    assert.equal(game.terrainVersion, 0);
  }
});

test('computer uses the shotgun for a clear nearby target', t => {
  t.mock.method(Math, 'random', () => 0.5);
  const game = core.createGame('computer');
  game.terrain.fill(0);
  game.team = 1;
  game.active = 2;
  game.characters[2].x = 300; game.characters[2].y = 200;
  game.characters[0].x = 220; game.characters[0].y = 190;
  const shot = core.chooseShot(game);
  assert.equal(shot.weapon, 'shotgun');
  assert.equal(shot.facing, -1);
  advance(game, 61);
  assert.equal(game.characters[0].health, 65);
  assert.equal(game.phase, 'settling');
});
