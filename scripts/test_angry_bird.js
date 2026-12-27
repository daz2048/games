const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const levels = require('../angry-bird-0.2/levels.js');
const { SKINS } = require('../angry-bird-0.2/skins.js');
const flock = require('../angry-bird-0.2/flock.js');
const { WORLD, LEVEL_COUNT, BOAR_TYPES, BIRDS, buildLevel, starsFor } = levels;

const left = item => item.x - item.w / 2;
const right = item => item.x + item.w / 2;
const top = item => item.y - item.h / 2;
const bottom = item => item.y + item.h / 2;

test('the game ships 1000 levels', () => {
  assert.equal(LEVEL_COUNT, 1000);
});

test('every level has pigs, known birds and objects inside the world', () => {
  for (let i = 0; i < LEVEL_COUNT; i += 1) {
    const level = buildLevel(i);
    assert.ok(level.pigs.length > 0, `level ${i + 1} has no pigs`);
    assert.ok(level.birds.length >= 3, `level ${i + 1} has too few birds`);
    level.birds.forEach(type => assert.ok(BIRDS[type], `level ${i + 1}: unknown bird ${type}`));
    for (const item of [...level.blocks, ...level.pigs]) {
      assert.ok(left(item) >= 400 && right(item) <= WORLD.width, `level ${i + 1}: object outside play area`);
      assert.ok(top(item) >= 0 && bottom(item) <= WORLD.ground + 0.001, `level ${i + 1}: object below ground`);
    }
  }
});

test('no two objects overlap when a level is built', () => {
  for (let i = 0; i < LEVEL_COUNT; i += 1) {
    const items = [...buildLevel(i).blocks, ...buildLevel(i).pigs];
    for (let a = 0; a < items.length; a += 1) {
      for (let b = a + 1; b < items.length; b += 1) {
        const overlapX = Math.min(right(items[a]), right(items[b])) - Math.max(left(items[a]), left(items[b]));
        const overlapY = Math.min(bottom(items[a]), bottom(items[b])) - Math.max(top(items[a]), top(items[b]));
        // Circles use their bounding box, so allow a small corner overlap.
        assert.ok(overlapX <= 8 || overlapY <= 8, `level ${i + 1}: objects ${a} and ${b} overlap`);
      }
    }
  }
});

test('stars reward leftover birds', () => {
  assert.equal(starsFor(0, 3), 1);
  assert.equal(starsFor(1, 3), 2);
  assert.equal(starsFor(2, 3), 3);
  assert.equal(starsFor(2, 6), 2);
  assert.equal(starsFor(3, 6), 3);
});

test('requesting a missing level throws', () => {
  assert.throws(() => buildLevel(LEVEL_COUNT), RangeError);
});

const gameSource = fs.readFileSync(path.join(__dirname, '../angry-bird-0.2/game.js'), 'utf8');

function gameHarness({ missing, storage = new Map(), reduced = true } = {}) {
  const elements = new Map();
  const listeners = {};
  const errors = [];
  let active;
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id, hidden: false, disabled: false, children: [], listeners: {},
        focus() { active = this.id; },
        classList: { add() {}, remove() {} },
        scrollIntoView() {},
        setAttribute(name, value) { this[name] = value; },
        addEventListener(name, fn) { this.listeners[name] = fn; },
        append(...children) { this.children.push(...children); },
        querySelector() {
          if (id === 'panel-result') return [element('result-next'), element('result-retry'), element('result-levels')]
            .find(button => !button.disabled && !button.hidden);
          return null;
        },
      });
    }
    return elements.get(id);
  }
  const document = {
    getElementById: element,
    createElement: () => element(`created-${elements.size}`),
    addEventListener(name, fn) { listeners[name] = fn; },
  };
  element('fatal').hidden = true;
  let Scene;
  const Phaser = {
    Scene: class {},
    Math: { Clamp: (n, low, high) => Math.min(high, Math.max(low, n)), Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } },
    Core: { Events: { READY: 'ready', BLUR: 'blur' } },
    Scale: { FIT: 1, CENTER_BOTH: 2 },
    Game: class {
      constructor(config) { Scene = config.scene; this.events = { once() {} }; }
    },
  };
  const window = {
    AngryLevels: missing === 'levels' ? undefined : levels,
    AngrySkins: missing === 'skins' ? undefined : { SKINS },
    AngryFlock: missing === 'flock' ? undefined : flock,
    Phaser: missing === 'phaser' ? undefined : Phaser,
    matchMedia: () => ({ matches: reduced }),
  };
  const context = {
    window, document, Phaser: window.Phaser, location: { search: '?test' }, URLSearchParams,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    console: { error: error => errors.push(error.message), warn() {} },
  };
  vm.runInNewContext(gameSource, context);
  if (!Scene) return { element, errors };
  const scene = new Scene();
  Object.assign(scene, {
    buildBackdrop() {},
    loadLevel() {},
    matter: { add: { rectangle() {} }, world: { on() {} } },
    add: { graphics: () => ({ setDepth() { return this; } }) },
    input: { on() {} },
    game: { events: { on() {} } },
    scene: { pause() {}, resume() {} },
    sys: { visible: false, setVisible(value) { this.visible = value; } },
  });
  window.Phaser.Physics = { Matter: { Matter: {} } };
  scene.create();
  const { store, controller } = window.angryBird;
  store.data.sound = false;
  return { scene, controller, store, element, listeners, errors, debug: window.angryBird, active: () => active };
}

test('0.2 starts fresh and saves progress without changing the 0.1 save', () => {
  const oldKey = 'gry_angry_bird_0_1';
  const oldSave = JSON.stringify({ coins: 30, levels: { 0: { stars: 3, best: 1000 } } });
  const storage = new Map([[oldKey, oldSave]]);
  const { store } = gameHarness({ storage });
  assert.equal(store.data.coins, 0);
  assert.equal(store.unlocked(1), false);

  store.data.coins = 19;
  store.data.levels[0] = { stars: 1, best: 500 };
  store.save();

  const reloaded = gameHarness({ storage }).store;
  assert.equal(reloaded.data.coins, 19);
  assert.equal(reloaded.unlocked(1), true);
  assert.equal(storage.get(oldKey), oldSave);
});

test('missing startup scripts show and report the fatal error', () => {
  for (const [missing, message] of [['levels', 'level data'], ['skins', 'skins'], ['flock', 'shop birds'], ['phaser', 'Phaser']]) {
    const app = gameHarness({ missing });
    assert.equal(app.element('fatal').hidden, false);
    assert.match(app.errors[0], new RegExp(message));
  }
});

test('keyboard aims, launches and activates power without stealing button keys', () => {
  const { scene, element, listeners } = gameHarness();
  element('overlay').hidden = true;
  scene.state = 'aiming';
  scene.ending = false;
  scene.aimBird = { x: 150, y: 372, birdType: 'red', setPosition(x, y) { this.x = x; this.y = y; } };
  scene.drawAim = () => {};
  let launched = false;
  scene.launch = () => { launched = true; scene.state = 'flying'; };
  scene.aim = { clear() {} };
  const key = (name, interactive = false) => {
    let prevented = false;
    listeners.keydown({ key: name, target: { closest: () => interactive }, preventDefault() { prevented = true; } });
    return prevented;
  };
  assert.equal(key('ArrowLeft', true), false);
  for (let i = 0; i < 3; i += 1) assert.equal(key('ArrowLeft'), true);
  assert.equal(key(' '), true);
  assert.equal(launched, true);
  let used = false;
  scene.useAbility = () => { used = true; };
  assert.equal(key(' '), true);
  assert.equal(used, true);
});

test('explosion wakes sleeping blocks and pigs before imparting velocity', () => {
  const { scene } = gameHarness();
  const calls = [];
  scene.M = {
    Sleeping: { set(body, value) { calls.push(`wake:${body.id}:${value}`); body.isSleeping = value; } },
    Body: { setVelocity(body, velocity) { assert.equal(body.isSleeping, false); calls.push(`velocity:${body.id}`); body.velocity = velocity; } },
  };
  scene.items = ['block', 'pig'].map((id, i) => ({ x: 10 + i, y: 0, body: { id, isSleeping: true, velocity: { x: 0, y: 0 } } }));
  scene.flying = [];
  scene.flash = () => {};
  scene.hurt = () => {};
  scene.explode({ x: 0, y: 0, destroy() {} });
  assert.deepEqual(calls, ['wake:block:false', 'velocity:block', 'wake:pig:false', 'velocity:pig']);
});

test('late victory counts the bird already on the sling', () => {
  const { scene, element } = gameHarness();
  let callback;
  scene.time = { delayedCall(ms, fn) { callback = fn; return {}; } };
  scene.state = 'aiming';
  scene.ending = false;
  scene.pigs = [];
  scene.processDirty = () => {};
  scene.queue = ['red'];
  scene.aimBird = {};
  scene.birdTotal = 3;
  scene.pigsTotal = 1;
  scene.levelIndex = 0;
  scene.score = 5000;
  scene.advance(16);
  assert.equal(scene.ending, true);
  callback();
  assert.equal(scene.score, 25000);
  assert.equal(element('result-stars')['aria-label'], '3 of 3 stars');
});

test('result focus skips hidden next button and paused levels cancel the timer', () => {
  const { scene, controller, element, active } = gameHarness();
  for (const result of [{ win: false, level: 0 }, { win: true, level: LEVEL_COUNT - 1 }]) {
    controller.onResult({ ...result, stars: 1, pigs: 1, score: 0 });
    assert.equal(active(), 'result-retry');
  }
  let removed = false;
  scene.state = 'flying';
  scene.paused = true;
  scene.endTimer = { remove() { removed = true; } };
  controller.levelsFromPause();
  assert.equal(scene.state, 'menu');
  assert.equal(scene.paused, true);
  assert.equal(scene.endTimer, null);
  assert.equal(removed, true);
  assert.equal(element('pause').disabled, true);
});

test('the game stays playable in 2D when the 3D view cannot start', async () => {
  // Dynamic import is unavailable inside this harness, like on a page opened from disk.
  const { scene, controller, debug } = gameHarness();
  await controller.viewReady;
  assert.equal(debug.view, null);
  assert.equal(scene.sys.visible, true);
});

test('the 3D camera maps the physics plane exactly onto the playfield', async () => {
  const { placeCamera, toX, toY, EYE } = await import('../angry-bird-0.2/view3d.js');
  const THREE = await import('../minecraft/shared/vendor/three/0.180.0/three.module.js');
  const camera = new THREE.PerspectiveCamera();
  for (const eye of [EYE, { x: 90, y: 40, distance: EYE.distance }]) {
    placeCamera(camera, eye);
    for (const [x, y] of [[0, 0], [150, 372], [960, 540], [700, 480]]) {
      const point = new THREE.Vector3(toX(x), toY(y), 0).project(camera);
      assert.ok(Math.abs((point.x + 1) * 480 - x) < 0.01, `x ${x} drew at ${(point.x + 1) * 480}`);
      assert.ok(Math.abs((1 - point.y) * 270 - y) < 0.01, `y ${y} drew at ${(1 - point.y) * 270}`);
    }
  }
});

test('every five levels use the next 3D setting', async () => {
  const { THEMES, themeIndex } = await import('../angry-bird-0.2/themes3d.js');
  assert.deepEqual([0, 4, 5, 9, 10, 15, 19].map(level => THEMES[themeIndex(level)].id),
    ['meadow', 'meadow', 'autumn', 'autumn', 'sunset', 'night', 'night']);
  assert.equal(THEMES[themeIndex(20)].id, 'darkforest');
  const used = new Set(Array.from({ length: LEVEL_COUNT }, (_, level) => themeIndex(level)));
  assert.equal(used.size, THEMES.length);
  assert.equal(gameHarness().debug.CHAPTERS.length, THEMES.length);
});

test('3D models follow removed objects and changed skins', async () => {
  const { syncModels } = await import('../angry-bird-0.2/view3d.js');
  const models = new Map();
  const removed = [];
  const create = object => ({ name: object.name, skinId: object.skinId });
  const bird = { name: 'bird', skinId: 'classic' };
  const block = { name: 'block' };
  syncModels(models, [bird, block], create, model => removed.push(model.name));
  const kept = models.get(bird);
  syncModels(models, [bird], create, model => removed.push(model.name));
  assert.deepEqual(removed, ['block']);
  assert.equal(models.get(bird), kept);
  bird.skinId = 'crown';
  syncModels(models, [bird], create, model => removed.push(model.name));
  assert.equal(models.get(bird).skinId, 'crown');
  assert.equal(models.size, 1);
});

test('M loads the treasure bird, which defeats any boar it touches', () => {
  const { scene, element, listeners } = gameHarness();
  element('overlay').hidden = true;
  const press = () => listeners.keydown({ key: 'm', target: { closest: () => false }, preventDefault() {} });
  scene.textures = { exists: () => true };
  scene.time = { now: 0 };
  scene.flash = () => {};
  scene.ending = false;
  scene.score = 0;
  scene.aimBird = { birdType: 'blue', skinId: 'classic', setTexture() {} };
  scene.state = 'flying';
  press();
  assert.equal(scene.aimBird.birdType, 'blue');
  scene.state = 'aiming';
  press();
  assert.equal(scene.aimBird.birdType, 'treasure');
  press();
  assert.equal(scene.aimBird.birdType, 'blue');

  const pigs = [25, 100].map(hp => ({ kind: 'pig', active: true, hp, maxHp: hp }));
  const block = { kind: 'block', active: true, hp: 70, maxHp: 70 };
  const bird = { kind: 'bird', birdType: 'treasure', body: {} };
  scene.pigs = pigs;
  scene.flying = [bird];
  const body = gameObject => ({ gameObject, velocity: { x: 0, y: 0 }, mass: 1 });
  scene.onCollision({ pairs: [{ bodyA: body(block), bodyB: body(bird) }] });
  assert.ok(pigs.every(pig => pig.hp > 0));
  scene.onCollision({ pairs: [{ bodyA: body(pigs[0]), bodyB: body(bird) }] });
  assert.ok(pigs[0].hp <= 0);
  assert.equal(block.hp, 70);
});

test('landing does not hurt boars, but birds, moving blocks and long logs do', () => {
  const { scene } = gameHarness();
  scene.time = { now: 0 };
  scene.flying = [];
  const still = { x: 0, y: 0 };
  const fast = { x: 0, y: 12 };
  const damage = (other, pigVelocity, extra = {}) => {
    const pig = { kind: 'pig', active: true, hp: 100, maxHp: 100, x: 0, y: 50, ...extra };
    scene.onCollision({ pairs: [{ bodyA: { gameObject: pig, velocity: pigVelocity, mass: 2 }, bodyB: other, collision: { supports: [{ x: 0, y: 30 }] } }] });
    return 100 - pig.hp;
  };
  const thing = (kind, velocity, size = [40, 40]) => ({ gameObject: { kind, material: 'wood', active: true, size, x: 0, y: 20, body: {} }, velocity, mass: 3 });
  assert.equal(damage({ isStatic: true, velocity: still }, fast), 0);
  assert.equal(damage(thing('block', still), fast), 0);
  assert.equal(damage(thing('pig', fast), still), 0);
  assert.ok(damage(thing('block', fast), still) > 0);
  assert.ok(damage(thing('bird', fast), still) > 0);

  const slow = { x: 0, y: 3 };
  assert.ok(damage(thing('block', slow), still) < 100);
  assert.ok(damage(thing('block', slow, [140, 20]), still) >= 100);
  assert.equal(damage(thing('block', still, [140, 20]), still), 0);
  const bossDamage = damage(thing('block', slow, [140, 20]), still, { boss: 'iron' });
  assert.ok(bossDamage > 0 && bossDamage < 100);
});

test('a fall of three boar heights is fatal on landing, a shorter one is not', () => {
  const { scene } = gameHarness();
  const drop = height => {
    const pig = { kind: 'pig', active: true, hp: 25, maxHp: 25, radius: 22, y: 100, fallFrom: 100, body: { velocity: { y: 5 } } };
    scene.pigs = [pig];
    scene.checkFalls();
    pig.y = 100 + height;
    scene.checkFalls();
    assert.equal(pig.hp, 25);
    pig.body.velocity.y = 0;
    scene.checkFalls();
    return pig.hp > 0;
  };
  assert.equal(drop(125), true);
  assert.equal(drop(135), false);
});

test('every 25th level has its own boss and no other level has one', () => {
  const bosses = new Map();
  for (let i = 0; i < LEVEL_COUNT; i += 1) buildLevel(i).pigs.forEach(pig => { if (pig.boss) bosses.set(i + 1, pig.boss); });
  assert.deepEqual([...bosses.keys()], Array.from({ length: 40 }, (_, i) => (i + 1) * 25));
  assert.equal(new Set(bosses.values()).size, 40);
});

test('breaking a block wakes the boars resting on it', () => {
  const { scene } = gameHarness();
  const woken = [];
  scene.M = { Sleeping: { set(body, value) { if (!value) woken.push(body.id); } } };
  scene.addScore = () => {};
  scene.puff = () => {};
  const block = { kind: 'block', material: 'wood', body: { id: 'block' }, destroy() {} };
  const pig = { kind: 'pig', body: { id: 'pig' } };
  scene.blocks = [block];
  scene.items = [block, pig];
  scene.destroyItem(block);
  assert.deepEqual(woken, ['pig']);
});

test('a boar pushed out of view is defeated, one at the edge is not', () => {
  const { scene } = gameHarness();
  scene.state = 'aiming';
  scene.ending = false;
  scene.processDirty = () => {};
  const pig = x => ({ kind: 'pig', active: true, radius: 22, x, y: 0, fallFrom: 0, body: { velocity: { y: 0 } }, hp: 25, maxHp: 25 });
  scene.pigs = [pig(WORLD.width + 10), pig(WORLD.width + 40)];
  scene.advance(16);
  assert.deepEqual(scene.pigs.map(item => item.hp > 0), [true, false]);
});

test('added levels are repeatable, named and all different', () => {
  const layouts = new Set();
  const names = new Set();
  for (let i = 0; i < LEVEL_COUNT; i += 1) {
    const level = buildLevel(i);
    assert.deepEqual(buildLevel(i), level);
    layouts.add(JSON.stringify([level.blocks, level.pigs]));
    names.add(level.name);
  }
  assert.equal(layouts.size, LEVEL_COUNT);
  assert.equal(names.size, LEVEL_COUNT);
});

test('the shop has 68 different skins and keeps skins bought earlier', () => {
  assert.equal(SKINS.length, 68);
  assert.equal(new Set(SKINS.map(skin => skin.id)).size, 68);
  assert.equal(new Set(SKINS.map(skin => skin.name)).size, 68);
  SKINS.filter(skin => !['none', 'cap', 'headband', 'party', 'shades', 'tophat', 'halo', 'crown'].includes(skin.hat))
    .forEach(skin => assert.ok(skin.parts && skin.parts.length, `${skin.id} has no costume`));
  const save = { coins: 5, owned: ['classic', 'crown', 'halo'], skin: 'crown', levels: {} };
  const { store } = gameHarness({ storage: new Map([['gry_angry_bird_0_2', JSON.stringify(save)]]) });
  assert.deepEqual([...store.data.owned], ['classic', 'crown', 'halo']);
  assert.equal(store.data.skin, 'crown');
});

test('shop birds cost about ten levels of coins, are saved and join each level first', () => {
  const storage = new Map();
  const { store, controller, scene } = gameHarness({ storage });
  controller.renderShop = () => {};
  const [stork] = flock.FLOCK;
  store.data.coins = stork.price - 1;
  controller.chooseBird(stork);
  assert.deepEqual([...store.data.birds], []);
  store.data.coins = stork.price + 5;
  controller.chooseBird(stork);
  assert.equal(store.data.coins, 5);
  assert.deepEqual([...scene.flockFor(['red', 'blue'])], [stork.id, 'red', 'blue']);
  const reloaded = gameHarness({ storage });
  assert.equal(reloaded.store.data.companion, stork.id);
  reloaded.controller.renderShop = () => {};
  reloaded.controller.chooseBird(stork);
  assert.equal(reloaded.store.data.coins, 5);
  assert.deepEqual([...reloaded.scene.flockFor(['red'])], ['red']);

  const perLevel = Array.from({ length: 45 }, (_, i) => buildLevel(i + 5).pigs.length * 4 + 20);
  const average = perLevel.reduce((sum, coins) => sum + coins, 0) / perLevel.length;
  flock.FLOCK.forEach(bird => assert.ok(bird.price / average >= 9 && bird.price / average <= 14, `${bird.name}: ${(bird.price / average).toFixed(1)} levels`));
});

test('the treasure bird uses every power at once, then drills before exploding', () => {
  const { scene } = gameHarness();
  const makeBird = (birdType, x, y) => ({
    kind: 'bird', birdType, x, y, active: true, scale: 1, body: { velocity: { x: 10, y: 0 } },
    setScale(value) { this.scale = value; }, setVelocity(vx, vy) { this.body.velocity = { x: vx, y: vy }; },
  });
  scene.time = { now: 0 };
  scene.spawnBird = (type, x, y) => makeBird(type, x, y);
  let pushed = 0;
  scene.M = { Sleeping: { set() {} }, Body: { setVelocity() { pushed += 1; } } };
  const pig = { kind: 'pig', active: true, x: 500, y: 400, hp: 25, maxHp: 25, body: { velocity: { x: 0, y: 0 } } };
  const lead = makeBird('treasure', 400, 300);
  scene.items = [pig];
  scene.pigs = [pig];
  scene.flying = [lead];
  scene.useAbility();

  const birds = scene.flying.filter(bird => bird.birdType === 'treasure');
  assert.equal(birds.length, 15);
  assert.equal(scene.flying.filter(bird => bird.birdType === 'egg').length, 1);
  assert.equal(pushed, 1);
  assert.ok(birds.every(bird => bird.scale > 1 && bird.drill > 0 && bird.blast));
  assert.ok(lead.body.velocity.x > 0 && lead.body.velocity.y > 0);
  assert.ok(Math.hypot(lead.body.velocity.x, lead.body.velocity.y) > 20);

  const exploded = [];
  scene.explode = (bird, blast) => { exploded.push(blast.radius); scene.flying = scene.flying.filter(item => item !== bird); };
  const touch = target => {
    scene.onCollision({ pairs: [{ bodyA: { gameObject: lead, velocity: { x: 0, y: 0 }, mass: 1 }, bodyB: { gameObject: target, isStatic: !target, velocity: { x: 0, y: 0 }, mass: 1 } }] });
    scene.finishImpacts();
  };
  const drills = lead.drill;
  for (let i = 0; i < drills; i += 1) touch({ kind: 'block', active: true, hp: 70, maxHp: 70 });
  assert.deepEqual(exploded, []);
  touch(null);
  assert.equal(exploded.length, 1);
});

test('a treasure explosion wins only when it reaches a boar', () => {
  const { scene } = gameHarness();
  scene.M = { Sleeping: { set() {} }, Body: { setVelocity() {} } };
  scene.flash = () => {};
  const blastAt = distance => {
    const pig = { kind: 'pig', active: true, radius: 48, x: distance, y: 0, hp: 250, maxHp: 250, body: { velocity: { x: 0, y: 0 } } };
    const bird = { birdType: 'treasure', x: 0, y: 0, destroy() {} };
    scene.items = [pig];
    scene.pigs = [pig];
    scene.flying = [bird];
    scene.explode(bird);
    return pig.hp <= 0;
  };
  assert.equal(blastAt(120), true);
  assert.equal(blastAt(400), false);
});

function pilotHarness() {
  const game = gameHarness();
  const { scene, element } = game;
  element('overlay').hidden = true;
  Object.assign(scene, { time: { now: 0 }, state: 'flying', ending: false, laserLine() {}, flash() {} });
  const fired = [];
  scene.treasurePower = bird => fired.push(bird);
  const item = (kind, x, y, hp = 25) => ({ kind, x, y, hp, maxHp: hp, active: true, setTint() {}, body: { velocity: { x: 0, y: 0 } } });
  scene.M = { Sleeping: { set() {} }, Body: { setVelocity(body, velocity) { body.velocity = velocity; } } };
  scene.drawShots = () => {};
  scene.announce = () => {};
  scene.knockouts = 0;
  scene.addPig = ({ x, y, boss }) => {
    const pig = { ...item('pig', x, y, boss ? 4000 : 25), boss, radius: boss ? 105 : 22, setVelocity() {}, setFixedRotation() {} };
    scene.pigs.push(pig);
    scene.items.push(pig);
  };
  const bird = {
    kind: 'bird', birdType: 'treasure', x: 300, y: 200, active: true, body: { velocity: { x: 9, y: 0 } },
    setScale() {}, setSensor(value) { this.sensor = value; }, setIgnoreGravity() {}, setFlipX() {}, setVelocity(x, y) { this.body.velocity = { x, y }; },
  };
  const pigs = [item('pig', 500, 200), item('pig', 800, 440, 250)];
  const blocks = [item('block', 650, 200, 200), item('block', 300, 440, 200)];
  Object.assign(scene, { pigs, blocks, items: [...pigs, ...blocks], flying: [bird] });
  const key = (type, name) => game.listeners[type]({ key: name, target: { closest: () => false }, preventDefault() {} });
  return { ...game, bird, pigs, blocks, fired, key };
}

test('the treasure bird flies, switches weapons and defeats every boar by itself', () => {
  const { scene, bird, fired } = pilotHarness();
  scene.beginPilot(bird);
  let mega = 0;
  let megaHits = 0;
  let power = 1;
  const weapons = [];
  const places = new Set();
  const { shoot } = scene;
  scene.shoot = function record() { weapons.push(this.weapon); shoot.call(this); };
  for (let i = 0; i < 3600 && scene.pilot; i += 1) {
    power = Math.max(power, scene.pilot.power);
    const boss = scene.pigs.find(pig => pig.boss === 'mega');
    const health = boss && boss.hp;
    scene.pigs.forEach(pig => { pig.safe = Math.max(0, (pig.safe || 0) - 16); pig.y = Math.min(440, pig.y + 9); });
    scene.onMove({ worldX: 20, worldY: 20 });
    scene.runStorm(16);
    scene.steerPilot(16);
    scene.stepShots(16);
    bird.x += bird.body.velocity.x;
    bird.y += bird.body.velocity.y;
    places.add(Math.round(bird.x / 100));
    if (boss && boss.hp < health) megaHits += 1;
    if (boss && boss.hp <= 0) mega += 1;
    const down = scene.pigs.filter(pig => pig.hp <= 0);
    scene.items = scene.items.filter(item => item.hp > 0);
    scene.pigs = scene.pigs.filter(item => item.hp > 0);
    scene.blastAt = () => {};
    down.forEach(pig => scene.knockout(pig));
    delete scene.blastAt;
  }
  assert.equal(mega, 1);
  assert.ok(megaHits > 10, 'the Mega Boar takes more than one hit');
  assert.equal(power, 4);
  assert.equal(scene.knockouts, 2 + 40 + 1);
  assert.equal(scene.pigs.length, 0);
  assert.equal(fired.length, 1);
  assert.ok(new Set(weapons).size >= 2, `used only ${[...new Set(weapons)]}`);
  assert.ok(places.size >= 3, 'he moves around, and moving the mouse does not steer him');
});

test('holding the button takes over and letting go hands control back', () => {
  const { scene, bird, controller, key } = pilotHarness();
  scene.beginPilot(bird);
  scene.onDown({ worldX: 100, worldY: 100 });
  scene.steerPilot(16);
  assert.ok(bird.body.velocity.x < -5 && bird.body.velocity.y < -5);
  key('keydown', 'ArrowRight');
  scene.steerPilot(16);
  assert.ok(bird.body.velocity.x < -5, 'arrow keys do not steer');
  scene.onUp();
  assert.equal(scene.pilot.manual, false);
  controller.pickWeapon(3);
  for (let i = 0; i < 3; i += 1) scene.steerPilot(400);
  assert.equal(scene.weapon, 3, 'he keeps the weapon the player picked');
});

test('laser eyes hit the nearest boar and everything behind it, touching smashes blocks', () => {
  const { scene, bird, pigs, blocks, fired, key } = pilotHarness();
  scene.beginPilot(bird);
  scene.onDown({ worldX: 300, worldY: 200 });
  scene.steerPilot(16);
  assert.deepEqual([pigs[0].hp <= 0, blocks[0].hp <= 0, pigs[1].hp > 0, blocks[1].hp > 0], [true, true, true, true]);
  scene.onUp();
  scene.steerPilot(500);
  assert.ok(pigs[1].hp > 0);
  scene.onCollision({ pairs: [{ bodyA: { gameObject: bird, velocity: { x: 0, y: 0 }, mass: 1 }, bodyB: { gameObject: blocks[1], velocity: { x: 0, y: 0 }, mass: 1 } }] });
  assert.ok(blocks[1].hp <= 0);
  key('keydown', ' ');
  key('keydown', ' ');
  assert.deepEqual(fired, [bird]);
  assert.equal(scene.pilot, null);
  assert.equal(bird.sensor, false);
});

test('each of the six weapons can be picked with its number and clears the level', () => {
  for (const number of [1, 2, 3, 4, 5, 6]) {
    const { scene, bird, controller, element, key } = pilotHarness();
    scene.beginPilot(bird);
    scene.pilot.rush = { left: 0, wait: 0, mega: true };
    assert.equal(element('weapons').hidden, false);
    key('keydown', String(number));
    assert.equal(controller.weaponButtons.findIndex(button => button['aria-pressed'] === 'true'), number - 1);
    scene.onDown({ worldX: 300, worldY: 200 });
    const { items } = scene;
    for (let i = 0; i < 700 && items.some(item => item.hp > 0); i += 1) {
      scene.runStorm(16);
      scene.steerPilot(16);
      scene.stepShots(16);
      items.forEach(item => { item.x += item.body.velocity.x; item.y += item.body.velocity.y; });
    }
    assert.ok(items.every(item => item.hp <= 0), `weapon ${number} left something standing`);
    scene.endPilot();
    assert.equal(element('weapons').hidden, true);
  }
});

test('the storm starts by itself when nothing is left to hit', () => {
  for (const manual of [false, true]) {
    const { scene, bird, blocks, fired } = pilotHarness();
    scene.beginPilot(bird);
    if (manual) scene.onDown({ worldX: 300, worldY: 200 });
    scene.pilot.rush = { left: 0, wait: 0, mega: true };
    scene.pigs = [];
    scene.items = blocks;
    scene.steerPilot(16);
    assert.equal(fired.length, manual ? 0 : 1);
    if (!manual) continue;
    scene.items = [];
    scene.steerPilot(16);
    assert.equal(fired.length, 1);
  }
});

test('all game files load with one version number', () => {
  const folder = path.join(__dirname, '../angry-bird-0.2');
  const versions = new Set();
  fs.readdirSync(folder).filter(name => /\.(js|html)$/.test(name)).forEach(name => {
    const source = fs.readFileSync(path.join(folder, name), 'utf8');
    for (const [, file, version] of source.matchAll(/(?:from |import\(|src=|href=)['"](?:\.\/)?([\w-]+\.(?:js|css))(?:\?v=(\d+))?['"]/g)) {
      assert.ok(version, `${name} loads ${file} without a version`);
      versions.add(version);
    }
  });
  assert.equal(versions.size, 1);
});

test('the golden storm defeats every boar and block', () => {
  const { scene, controller } = gameHarness({ reduced: false });
  scene.cameras = { main: { shake() {} } };
  const finale = [];
  let slow = 1;
  scene.setGameSpeed = value => { slow = value; };
  scene.M = { Sleeping: { set() {} }, Body: { setVelocity() {} } };
  let timer = null;
  scene.time = { now: 0, delayedCall(ms, run) { timer = run; return { remove() {} }; } };
  ['flash', 'lightning', 'dropDiamond', 'addScore', 'puff', 'addTrail', 'retireBird'].forEach(name => { scene[name] = () => {}; });
  ['summonGiant', 'sweepLight', 'openVoid', 'supernova'].forEach(name => { scene[name] = () => finale.push(name); });
  const body = () => ({ velocity: { x: 0, y: 0 }, speed: 0, angularSpeed: 0 });
  const item = (kind, x, hp, extra) => ({ kind, x, y: 440, hp, maxHp: hp, active: true, body: body(), setTint() {}, setTexture() {}, destroy() { this.active = false; }, ...extra });
  const pigs = [item('pig', 600, 25, { radius: 22, fallFrom: 440 }), item('pig', 800, 250, { radius: 48, fallFrom: 440, boss: 'king' })];
  const blocks = [550, 650, 750].map(x => item('block', x, 200, { material: 'stone', size: [40, 40], cracked: true }));
  const makeBird = (type, x, y) => ({ kind: 'bird', birdType: type, x, y, age: 0, still: 0, active: true, body: body(), setScale() {}, setVelocity() {}, destroy() {} });
  scene.spawnBird = makeBird;
  Object.assign(scene, { items: [...pigs, ...blocks], pigs, blocks, state: 'flying', ending: false, flying: [makeBird('treasure', 400, 100)] });

  scene.useAbility();
  scene.advance(16);
  assert.ok(scene.storm.length > 0);
  scene.flying = [];
  for (let i = 0; i < 40; i += 1) scene.advance(50);
  assert.equal(scene.pigs.length, 0);
  assert.equal(timer, null, 'the level waits for the storm to finish');
  for (let i = 0; i < 45; i += 1) scene.advance(50);
  assert.deepEqual(finale, ['summonGiant', 'sweepLight', 'openVoid', 'supernova']);
  assert.equal(scene.blocks.length, 0);
  assert.equal(scene.storm.length, 0);
  assert.equal(typeof timer, 'function');
  assert.equal(slow, 1);

  let result;
  controller.onResult = value => { result = value; };
  Object.assign(scene, { queue: [], aimBird: null, birdTotal: 5, score: 700 });
  timer();
  assert.equal(result.score, 7000);
  assert.equal(result.stars, 3, 'the god always earns three stars');
});

test('M turns an ordinary bird in flight into the treasure bird and uses its powers', () => {
  const { scene, element, listeners } = gameHarness();
  element('overlay').hidden = true;
  const makeBird = (birdType, x, y) => ({ birdType, x, y, active: true, body: { velocity: { x: 9, y: 1 } }, setScale() {}, setSensor() {}, setIgnoreGravity() {}, destroy() { this.active = false; } });
  scene.spawnBird = makeBird;
  const fired = [];
  scene.treasurePower = bird => fired.push([bird.birdType, bird.x, bird.y]);
  const mortal = makeBird('red', 420, 250);
  scene.flying = [mortal];
  scene.state = 'flying';
  scene.ending = false;
  const press = () => listeners.keydown({ key: 'm', target: { closest: () => false }, preventDefault() {} });
  press();
  press();
  assert.deepEqual(fired, [['treasure', 420, 250]]);
  assert.equal(mortal.active, false);
  assert.equal(scene.flying.length, 1);
});

test('the level menu opens at the next level and turns pages of 50', () => {
  const { store, controller, element, active } = gameHarness();
  for (let i = 0; i < 163; i += 1) store.data.levels[i] = { stars: 1, best: 1 };
  controller.openLevels();
  assert.equal(element('levels-title').textContent, 'Levels 151\u2013200');
  assert.equal(controller.nextLevelButton['aria-label'], 'Level 164, 0 stars');
  assert.equal(active(), controller.nextLevelButton.id);
  controller.turnLevelPage(-1);
  assert.equal(element('levels-title').textContent, 'Levels 101\u2013150');
  controller.showLevelPage(1);
  controller.turnLevelPage(-1);
  assert.equal(element('levels-prev').disabled, true);
  assert.equal(active(), 'levels-next');
  controller.showLevelPage(999);
  assert.equal(element('levels-title').textContent, 'Levels 951\u20131000');
  assert.equal(element('levels-next').disabled, true);
});

test('each special boar appears in its first level and never earlier', () => {
  const first = {};
  for (let i = 0; i < LEVEL_COUNT; i += 1) buildLevel(i).pigs.forEach(pig => { if (pig.type && !first[pig.type]) first[pig.type] = i + 1; });
  assert.deepEqual(first, Object.fromEntries(Object.entries(BOAR_TYPES).map(([id, kind]) => [id, kind.from])));
});

test('special boars: bubbles, bombs, gold, balloons and doctors', () => {
  const { scene, store, controller } = gameHarness();
  scene.textures = { exists: () => true };
  scene.M = { Sleeping: { set() {} }, Body: { setVelocity(body, velocity) { body.velocity = velocity; } } };
  ['flash', 'puff', 'addScore'].forEach(name => { scene[name] = () => {}; });
  const boar = (type, extra) => ({ kind: 'pig', type, active: true, radius: 22, x: 700, y: 400, fallFrom: 400, hp: 25, maxHp: 25, body: { velocity: { x: 0, y: 0 } }, setTexture() {}, destroy() { this.active = false; }, ...extra });
  const enter = (...pigs) => { scene.pigs = pigs; scene.items = pigs.slice(); };

  const bubble = boar('bubble', { shield: true, safe: 0 });
  enter(bubble);
  scene.hurt(bubble, 20);
  scene.hurt(bubble, 20);
  assert.equal(bubble.hp, 25);
  scene.tickBoars(1000);
  scene.hurt(bubble, 20);
  assert.equal(bubble.hp, 5);
  const fresh = boar('bubble', { shield: true, safe: 0 });
  scene.defeat(fresh);
  assert.ok(fresh.hp <= 0);

  const blasts = [];
  scene.blastAt = (x, y) => blasts.push([x, y]);
  const bomber = boar('bomber');
  enter(bomber);
  scene.destroyItem(bomber);
  scene.runStorm(50);
  assert.equal(blasts.length, 0);
  scene.runStorm(200);
  assert.deepEqual(blasts, [[700, 400]]);

  scene.bonusCoins = 0;
  const golden = boar('golden');
  enter(golden);
  scene.destroyItem(golden);
  assert.equal(scene.bonusCoins, BOAR_TYPES.golden.coins);
  const before = store.data.coins;
  controller.onResult({ win: true, stars: 1, pigs: 1, score: 0, level: 3, bonus: scene.bonusCoins });
  assert.equal(store.data.coins - before, 4 + 5 + 10 + BOAR_TYPES.golden.coins);

  const floating = boar('balloon', { y: 470, fallFrom: 200, body: { velocity: { x: 0, y: 9 } } });
  const popped = boar('balloon', { hp: 10, y: 470, fallFrom: 200, body: { velocity: { x: 0, y: 9 } } });
  enter(floating, popped);
  scene.tickBoars(16);
  assert.ok(floating.body.velocity.y < 2 && floating.fallFrom === 470);
  assert.ok(popped.body.velocity.y === 9 && popped.fallFrom === 200);

  const patient = boar(undefined, { hp: 5 });
  const boss = boar(undefined, { hp: 50, maxHp: 200, boss: 'chef' });
  enter(patient, boss);
  scene.healBoars();
  assert.equal(patient.hp, 5);
  enter(patient, boss, boar('doctor'));
  scene.healBoars();
  assert.equal(patient.hp, 25);
  assert.equal(boss.hp, 50);
});

test('a win with the treasure bird pays three times the coins', () => {
  const { store, controller } = gameHarness();
  const win = blessed => {
    const before = store.data.coins;
    controller.onResult({ win: true, stars: 3, pigs: 4, score: 0, level: 5, bonus: 20, blessed });
    return store.data.coins - before;
  };
  win(false);
  assert.equal(win(true), win(false) * 3);
});

test('nothing pushes the Mega Boar out of the fight', () => {
  const { scene } = pilotHarness();
  const boar = tough => ({ kind: 'pig', tough, safe: 0, active: true, x: 760, y: 300, hp: 4000, maxHp: 4000, body: { velocity: { x: 0, y: 0 } } });
  const [mega, ordinary] = [boar(true), boar(false)];
  scene.pigs = [mega, ordinary];
  scene.items = [mega, ordinary];
  scene.blastAt(700, 300, { radius: 150, damage: 10, push: 11 });
  scene.pull(mega, 9, -9);
  assert.deepEqual(mega.body.velocity, { x: 0, y: 0 });
  assert.ok(ordinary.body.velocity.x > 0);
  mega.x = 940;
  scene.tickBoars(16);
  assert.ok(mega.body.velocity.x < 0, 'he walks back to his place');
});

test('the last level is the Golden Wasteland with every kind of boar, open from the start', () => {
  const level = buildLevel(LEVEL_COUNT - 1);
  assert.equal(level.name, 'Golden Wasteland');
  assert.equal(level.health, 99999999);
  assert.deepEqual(level.pigs.filter(pig => pig.boss).map(pig => pig.boss), ['titan', 'king', 'mega', 'mpig']);
  assert.deepEqual(level.pigs.filter(pig => pig.type).map(pig => pig.type).sort(), Object.keys(BOAR_TYPES).sort());
  const { store } = gameHarness();
  assert.equal(store.unlocked(LEVEL_COUNT - 1), true);
  assert.equal(store.unlocked(LEVEL_COUNT - 2), false);
});

function duelHarness() {
  const game = pilotHarness();
  const { scene } = game;
  const rival = { kind: 'pig', boss: 'mpig', divine: true, tough: true, mighty: true, hits: 200, grit: 15, safe: 0, radius: 46, active: true, x: 700, y: 130, hp: 3000, maxHp: 3000, body: { velocity: { x: 0, y: 0 } } };
  scene.pigs = [rival];
  scene.items = [rival];
  scene.retireBird = bird => { scene.retired = bird; };
  return { ...game, rival };
}

test('the M Pig shoots the treasure bird down when it does not dodge', () => {
  const { scene, bird, fired } = duelHarness();
  scene.beginPilot(bird);
  const { hearts } = scene.pilot;
  assert.ok(hearts > 0);
  for (let i = 0; i < 4000 && scene.pilot; i += 1) {
    scene.duel(16);
    scene.stepShots(16);
  }
  assert.equal(scene.pilot, null);
  assert.equal(scene.retired, bird);
  assert.equal(fired.length, 0, 'no Golden Storm after losing the duel');
  assert.equal(scene.shots.length, 0);
});

test('a player who steps aside dodges most bolts', () => {
  const { scene, bird } = duelHarness();
  scene.beginPilot(bird);
  const { hearts } = scene.pilot;
  let fired = 0;
  for (let i = 0; i < 1200 && scene.pilot; i += 1) {
    const before = scene.shots.length;
    scene.duel(16);
    fired += scene.shots.length - before;
    const distance = shot => Math.hypot(shot.x - bird.x, shot.y - bird.y);
    const [bolt] = scene.shots.slice().sort((a, b) => distance(a) - distance(b));
    const step = { x: (330 - bird.x) * 0.05, y: (240 - bird.y) * 0.05 };
    if (bolt && distance(bolt) < 190) {
      // Away from the line the bolt flies along.
      const speed = Math.hypot(bolt.vx, bolt.vy);
      const side = (bird.x - bolt.x) * bolt.vy - (bird.y - bolt.y) * bolt.vx > 0 ? 1 : -1;
      Object.assign(step, { x: (bolt.vy / speed) * 13 * side, y: (-bolt.vx / speed) * 13 * side });
    }
    bird.x = Math.min(650, Math.max(40, bird.x + step.x));
    bird.y = Math.min(430, Math.max(40, bird.y + step.y));
    scene.stepShots(16);
  }
  const lost = hearts - (scene.pilot ? scene.pilot.hearts : 0);
  assert.ok(fired > 20);
  assert.ok(lost <= hearts / 2, `lost ${lost} of ${hearts} hearts to ${fired} bolts`);
});

test('divine powers wear the M Pig down slowly, ordinary birds hit it harder', () => {
  const { scene, bird, rival } = duelHarness();
  scene.beginPilot(bird);
  scene.hurt(rival, 2900);
  const loss = 3000 - rival.hp;
  assert.ok(loss > 0 && loss < 100, `one hit took ${loss}`);
  scene.hurt(rival, 2900);
  assert.equal(3000 - rival.hp, loss, 'hits right after each other count once');
  Object.assign(rival, { hp: 3000, safe: 0 });
  scene.godShot = false;
  scene.hurt(rival, 5);
  assert.equal(rival.hp, 2000);
  scene.dropBoar = () => {};
  scene.sparkleAt = () => {};
  scene.mPigTurn();
  assert.ok(rival.hp > 2000 && rival.hp < 2200, 'it recovers a little after each shot');
});

test('in the last level the army has a boss in every ten boars and then runs out', () => {
  const { scene } = duelHarness();
  scene.health = 99999999;
  scene.army = 100;
  const called = [];
  scene.dropBoar = spec => called.push(spec.boss || 'boar');
  scene.beginPilot(scene.flying[0]);
  for (let i = 0; i < 400; i += 1) scene.stepRush(200);
  assert.equal(called.length, 100);
  assert.equal(new Set(called.filter(name => name !== 'boar')).size, 10);
  assert.equal(scene.army, 0);
  assert.equal(scene.pilot.rush.mega, true, 'no second Mega Boar');
});

test('the level menu shows the Golden Wasteland on every page and it starts level 1000', () => {
  const { controller, element } = gameHarness();
  const started = [];
  controller.start = index => started.push(index + 1);
  controller.openLevels();
  assert.equal(element('wasteland').hidden, false);
  element('wasteland').listeners.click();
  assert.deepEqual(started, [1000]);
  const buttons = [];
  element('level-grid').append = item => buttons.push(item);
  controller.showLevelPage(19);
  assert.equal(element('wasteland').hidden, true);
  assert.match(buttons.at(-1)['aria-label'], /^Level 1000, Golden Wasteland, boss, 0 stars$/);
});

test('the Mega Boar takes over the shooting when the M Pig has fallen', () => {
  const { scene, bird, rival } = duelHarness();
  const mega = { ...rival, boss: 'mega', x: 850, y: 375, body: { velocity: { x: 0, y: 0 } } };
  scene.pigs = [mega, rival];
  assert.equal(scene.rival(), rival);
  rival.hp = 0;
  assert.equal(scene.rival(), mega);
  scene.beginPilot(bird);
  assert.ok(scene.pilot.hearts > 0);
  scene.duel(2000);
  assert.equal(scene.shots[0].x, mega.x);
});
