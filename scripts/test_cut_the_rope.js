const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const engine = require('../cut-the-rope-0.1/engine.js');

const { FPS } = engine;
const run = (world, frames) => {
  const events = [];
  for (let i = 0; i < frames; i += 1) events.push(...engine.step(world));
  return events;
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const hanging = extra => ({ candy: [480, 200], goal: [480, 460], ropes: [{ x: 480, y: 80 }], ...extra });

test('a rope holds the candy and a cut lets it fall into the mouth', () => {
  const world = engine.createWorld(hanging());
  run(world, FPS * 2);
  assert.equal(world.state, 'playing');
  assert.ok(Math.abs(distance(world.candy, world.ropes[0]) - 120) < 0.5);
  assert.ok(engine.act(world, ['cut', 0]));
  assert.ok(!engine.act(world, ['cut', 0]), 'a rope is cut only once');
  const events = run(world, FPS);
  assert.equal(world.state, 'won');
  assert.ok(events.some(event => event.type === 'win'));
});

test('a rope never stretches while the candy swings', () => {
  const world = engine.createWorld({ candy: [300, 100], ropes: [{ x: 480, y: 100 }] });
  for (let i = 0; i < FPS * 5; i += 1) {
    engine.step(world);
    assert.ok(distance(world.candy, world.ropes[0]) <= 180.5);
  }
  assert.equal(world.state, 'playing');
});

test('the simulation is deterministic', () => {
  const level = { candy: [300, 200], ropes: [{ x: 480, y: 60 }, { x: 200, y: 90 }] };
  const plan = [[5, 'cut', 1], [50, 'cut', 0]];
  assert.deepEqual(engine.simulate(level, plan, { path: true }).path, engine.simulate(level, plan, { path: true }).path);
});

test('stars are collected on the way and the candy is lost off screen', () => {
  const world = engine.createWorld({ candy: [100, 200], ropes: [{ x: 100, y: 80 }], stars: [[100, 320], [700, 100]] });
  engine.act(world, ['cut', 0]);
  run(world, FPS);
  assert.deepEqual(world.stars.map(star => star.taken), [true, false]);
  assert.equal(world.state, 'lost');
  assert.equal(world.reason, 'gone');
  assert.ok(!engine.act(world, ['cut', 0]), 'no moves after the end');
});

test('a swipe cuts only the ropes it crosses, including sagging ones', () => {
  const world = engine.createWorld(hanging({ ropes: [{ x: 480, y: 80 }, { x: 300, y: 80, length: 400 }] }));
  assert.deepEqual(engine.cutAlong(world, 450, 140, 510, 140), [0]);
  const shape = engine.ropeShape(world, 1, 24);
  const [x, y] = shape[12];
  assert.ok(y > 200, 'a slack rope hangs below the straight line');
  assert.deepEqual(engine.cutAlong(world, x, y - 12, x, y + 12), [1]);
});

test('bubbles float the candy up until popped', () => {
  const world = engine.createWorld({ candy: [480, 300], bubbles: [[480, 300]] });
  run(world, FPS);
  assert.equal(world.bubble, 0);
  assert.ok(world.candy.y < 260, 'floats up');
  const top = world.candy.y;
  assert.ok(engine.act(world, ['pop']));
  assert.ok(!engine.act(world, ['pop']));
  run(world, FPS / 2);
  assert.ok(world.candy.y > top, 'falls after popping');
});

test('bellows push the candy away only within their reach', () => {
  const world = engine.createWorld({ candy: [480, 200], ropes: [{ x: 480, y: 80 }], bellows: [[380, 200, 0], [100, 200, 0]] });
  engine.act(world, ['puff', 1]);
  run(world, 10);
  assert.ok(Math.abs(world.candy.x - 480) < 0.01);
  assert.ok(engine.act(world, ['puff', 0]));
  assert.ok(!engine.act(world, ['puff', 0]), 'bellows need a moment to refill');
  run(world, 15);
  assert.ok(world.candy.x > 500);
});

test('thorns ruin the candy, including moving ones', () => {
  const still = engine.createWorld({ candy: [480, 100], thorns: [{ x: 480, y: 300, length: 100 }] });
  run(still, FPS);
  assert.equal(still.reason, 'thorn');
  const moving = { candy: [480, 200], ropes: [{ x: 480, y: 80 }], thorns: [{ x: 250, y: 200, length: 60, angle: 90, move: [300, 0, 3] }] };
  assert.equal(engine.simulate(moving, [], { frames: FPS * 3 }).reason, 'thorn');
});

test('a waiting rope grabs candy that comes close', () => {
  const world = engine.createWorld({ candy: [400, 100], autos: [{ x: 400, y: 250, r: 80 }] });
  const events = run(world, FPS);
  assert.ok(events.some(event => event.type === 'attach'));
  assert.equal(world.ropes[0].attached, true);
  assert.equal(world.state, 'playing');
  assert.ok(distance(world.candy, world.ropes[0]) <= world.ropes[0].length + 0.5);
});

test('a spider eats candy it reaches and falls when its rope is cut', () => {
  const level = hanging({ ropes: [{ x: 480, y: 80, spider: { delay: 0.5, speed: 60 } }] });
  const eaten = engine.simulate(level);
  assert.equal(eaten.reason, 'spider');
  assert.ok(eaten.frame > FPS * 2);
  const world = engine.createWorld(level);
  run(world, FPS);
  engine.act(world, ['cut', 0]);
  assert.ok(engine.step(world) !== null);
  assert.equal(world.ropes[0].spider.gone, true);
});

test('sliding pins and winches move at a limited speed', () => {
  const world = engine.createWorld({ candy: [300, 250], ropes: [{ rail: [300, 80, 600, 80], length: 170 }, { x: 300, y: 100, winch: [50, 300] }] });
  engine.act(world, ['cut', 1]);
  engine.act(world, ['pin', 0, 2]);
  engine.step(world);
  assert.ok(world.ropes[0].x > 300 && world.ropes[0].x < 310);
  run(world, FPS * 2);
  assert.equal(world.ropes[0].x, 600);
  const reel = engine.createWorld({ candy: [300, 250], ropes: [{ x: 300, y: 100, winch: [50, 300] }] });
  engine.act(reel, ['reel', 0, 10]);
  run(reel, FPS);
  assert.equal(reel.ropes[0].length, 50);
  assert.ok(Math.abs(distance(reel.candy, reel.ropes[0]) - 50) < 1);
});

test('every text exists in English and Polish, including level tips and page labels', () => {
  const { TEXT } = require('../cut-the-rope-0.1/i18n.js');
  const { LEVELS } = require('../cut-the-rope-0.1/levels.js');
  const page = fs.readFileSync(path.join(__dirname, '../cut-the-rope-0.1/index.html'), 'utf8');
  assert.deepEqual(Object.keys(TEXT.pl).sort(), Object.keys(TEXT.en).sort());
  const used = [...page.matchAll(/data-i18n(?:-title|-aria)?="([^"]+)"/g)].map(match => match[1]);
  for (const key of [...used, ...LEVELS.map(level => level.tip).filter(Boolean)]) {
    assert.ok(TEXT.en[key], `missing text ${key}`);
  }
});

test('every level is beatable with three stars and none wins by itself', () => {
  const { LEVELS } = require('../cut-the-rope-0.1/levels.js');
  LEVELS.forEach((level, i) => {
    const run = engine.simulate(level, level.solution);
    assert.deepEqual([run.state, run.stars, run.failed], ['won', 3, 0], `level ${i + 1}: ${run.reason}`);
    assert.notEqual(engine.simulate(level, [], { frames: FPS * 30 }).state, 'won', `level ${i + 1} wins by itself`);
  });
});

test('levels.js matches the designs and each move has at least 0.2 s of slack', () => {
  const builder = require('./build_cut_the_rope_levels.js');
  const { LEVELS } = require('../cut-the-rope-0.1/levels.js');
  const layouts = new Set();
  LEVELS.forEach((level, i) => {
    const { world, index, ...data } = level;
    assert.deepEqual(builder.check(data), [], `level ${i + 1}`);
    layouts.add(JSON.stringify([data.candy, data.ropes, data.goal, data.thorns, data.bubbles]));
  });
  assert.equal(layouts.size, LEVELS.length, 'two levels share a layout');
  const worlds = builder.sources().map(({ id, designs }) => ({ id, levels: designs.map(builder.build) }));
  const file = fs.readFileSync(path.join(__dirname, '../cut-the-rope-0.1/levels.js'), 'utf8');
  assert.equal(file, builder.render(worlds), 'run node scripts/build_cut_the_rope_levels.js');
});

test('shop items have unique ids, because purchases are remembered by id', () => {
  const { OUTFITS, WRAPPERS, TRAILS } = require('../cut-the-rope-0.1/skins.js');
  const ids = [...OUTFITS, ...WRAPPERS, ...TRAILS].map(item => item.id);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('mushrooms bounce, logs teleport and switches turn gravity over', () => {
  const bounce = engine.createWorld({ candy: [480, 100], mushrooms: [{ x: 480, y: 400, length: 120 }] });
  const events = run(bounce, FPS);
  assert.ok(events.some(event => event.type === 'bounce'));
  assert.equal(bounce.state, 'playing');

  const logs = engine.createWorld({ candy: [200, 100], ropes: [{ x: 200, y: 300, length: 900 }], logs: [[200, 300, 700, 200, -90]] });
  const moved = run(logs, FPS * 2 / 3);
  assert.ok(moved.some(event => event.type === 'teleport'));
  assert.equal(logs.ropes[0].attached, false, 'logs take the candy off its ropes');
  assert.equal(logs.candy.x, 700);

  const tied = engine.createWorld({ candy: [200, 100], ropes: [{ x: 200, y: 40, length: 900, spider: { delay: 9, speed: 1 } }], logs: [[200, 300, 700, 200, -90]] });
  const loose = run(tied, FPS * 2 / 3);
  const [x, y] = loose.find(event => event.type === 'cut').shape.at(-1);
  assert.ok(Math.hypot(x - 200, y - 300) < 40, 'the loose rope ends at the entrance, not the exit');
  assert.ok(loose.some(event => event.type === 'spider-fall' && Math.abs(event.x - 200) < 1));

  const flip = engine.createWorld({ candy: [480, 300], switches: [[100, 100]] });
  engine.act(flip, ['gravity', 0]);
  run(flip, FPS / 3);
  assert.ok(flip.candy.y < 290);
});
