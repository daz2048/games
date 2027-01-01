import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVELS, WORLDS, levelById, levelConfig, worldLevels } from '../sim/levels.js';
import { RECIPE_IDS } from '../sim/mapgen.js';
import { createAI } from '../sim/ai.js';
import { createMatch, fire, step } from '../sim/match.js';
import { BONUS_KINDS, bonusStatus, checkObjective, objectiveStatus, targetsLeft } from '../sim/objectives.js';
import { COINS, applyResult, evaluate, isUnlocked, maxStars, nextLevel, resumeLevel, totalStars, worldProgress } from '../sim/campaign.js';
import { DEFAULT_SETTINGS, STORAGE_KEY, defaultProfile, loadProfile, sanitizeProfile, saveProfile } from '../sim/save.js';
import { HATS, PALETTES, buy, equip } from '../sim/wardrobe.js';
import { WEAPONS } from '../sim/weapons.js';
import { arena, hold, run } from './helpers.js';
import { overlaps } from '../sim/terrain.js';

const OBJECTIVES = ['eliminate', 'crates', 'survive', 'targets', 'boss'];

test('the campaign is six worlds of five levels and every fifth level is a boss', () => {
  assert.equal(LEVELS.length, 30);
  assert.equal(WORLDS.length, 6);
  LEVELS.forEach((level, index) => {
    assert.equal(level.id, index + 1);
    assert.equal(level.world, Math.floor(index / 5));
    assert.equal(level.boss, index % 5 === 4);
    assert.equal(level.objective.kind === 'boss', level.boss);
  });
  for (let world = 0; world < 6; world++) assert.equal(worldLevels(world).length, 5);
  assert.equal(levelById(7).name, 'Hollow Oak');
  assert.equal(levelById(99), null);
});

test('every level is well formed', () => {
  const names = new Set();
  for (const level of LEVELS) {
    assert.ok(!names.has(level.name), `duplicate name ${level.name}`);
    names.add(level.name);
    assert.ok(level.blurb.length > 20, `${level.name} needs a blurb`);
    assert.ok(RECIPE_IDS.includes(level.map.recipe), `${level.name}: unknown recipe`);
    assert.ok(OBJECTIVES.includes(level.objective.kind), `${level.name}: unknown objective`);
    assert.ok(level.bonuses.length === 2, `${level.name} needs two bonus goals`);
    for (const bonus of level.bonuses) assert.ok(BONUS_KINDS[bonus.kind], `${level.name}: unknown bonus ${bonus.kind}`);
    assert.equal(new Set(level.bonuses.map(b => b.id)).size, 2);
    if (level.objective.kind === 'targets') {
      const targets = level.objects.filter(o => o.target).length;
      assert.ok(targets >= 4 && level.objective.shots >= targets, `${level.name}: shot limit must allow every target`);
      assert.ok(level.objective.limit > 0);
    }
    if (level.objective.kind === 'crates') {
      const placed = level.objects.filter(o => o.type === 'crate').length;
      assert.ok(placed >= level.objective.count, `${level.name}: not enough crates placed`);
      assert.ok(level.objective.limit > 0);
    }
    if (level.objective.kind === 'boss') assert.ok(level.enemies.some(e => e.worms?.[0]?.boss));
    for (const o of level.objects ?? []) assert.ok(o.x > 0 && o.x < 1, `${level.name}: object x is a fraction of the width`);
  }
});

test('every level builds a match with every wormling placed and nothing decided yet', () => {
  for (const level of LEVELS) {
    const match = createMatch(levelConfig(level));
    assert.equal(match.teams.length, 1 + level.enemies.length, level.name);
    assert.equal(match.teams[0].worms.length, level.player.size);
    match.teams.forEach((team, i) => assert.ok(team.worms.length === (i === 0 ? level.player.size : level.enemies[i - 1].size)));
    assert.equal(match.result, null, `${level.name} starts decided`);
    assert.equal(checkObjective(match), null, `${level.name} starts decided`);
    for (const worm of match.worms) assert.ok(worm.y < match.waterY - 20, `${level.name}: ${worm.name} starts in the water`);
    const goal = level.objective;
    if (goal.kind === 'targets') assert.equal(targetsLeft(match), level.objects.filter(o => o.target).length);
    for (const team of match.teams) for (const id of Object.keys(team.ammo)) assert.ok(WEAPONS[id], `${level.name}: unknown weapon ${id}`);
    assert.ok(match.teams[0].ammo.rocket > 0);
  }
});

test('levels unlock tools world by world and the boss is bigger and tougher', () => {
  const kit = id => Object.keys(createMatch(levelConfig(levelById(id))).teams[0].ammo);
  assert.deepEqual(kit(1), ['rocket', 'grenade']);
  assert.ok(kit(6).includes('cluster') && !kit(6).includes('dynamite'));
  assert.ok(kit(11).includes('dynamite'));
  assert.ok(kit(16).includes('plank') && !kit(16).includes('warp'));
  assert.ok(kit(21).includes('warp'));
  assert.ok(kit(26).includes('seeker'));
  const match = createMatch(levelConfig(levelById(30)));
  const overworm = match.worms.find(w => w.boss);
  assert.ok(overworm.scale > 2 && overworm.hp >= 400 && overworm.resist > 1.5);
  assert.equal(match.teams[1].name, 'The Overworm');
  assert.equal(match.teams[0].color, 0);
  const azure = createMatch(levelConfig(levelById(19), { palette: 4 }));
  assert.equal(azure.teams[0].name, 'Azure');
  assert.equal(new Set(azure.teams.map(t => t.color)).size, 3, 'teams keep distinct colours');
});

test('level objects are placed on dry land whatever the recipe does', () => {
  const match = createMatch(levelConfig(levelById(24)));
  assert.equal(match.objects.filter(o => o.type === 'barrel').length, 11);
  for (const o of match.objects) assert.ok(o.y < match.waterY - 10, 'barrel above the lava');
});

test('level objects never start on top of a wormling', () => {
  for (const level of LEVELS.filter(l => l.objects?.length)) {
    const match = createMatch(levelConfig(level));
    for (const o of match.objects) {
      for (const w of match.worms) assert.ok(Math.abs(w.x - o.x) >= 30, `${level.name}: ${o.type} at ${Math.round(o.x)} is ${Math.round(Math.abs(w.x - o.x))} from ${w.name}`);
    }
  }
});

test('elimination wins for the player and a wiped team loses', () => {
  const win = arena({ config: { objective: { kind: 'eliminate' } }, teams: [{ size: 1 }, { size: 1 }] });
  win.worms[1].alive = false;
  assert.deepEqual(checkObjective(win), { winner: 0, reason: 'last-team' });
  const lose = arena({ config: { objective: { kind: 'eliminate' } }, teams: [{ size: 1 }, { size: 1 }] });
  lose.worms[0].alive = false;
  assert.deepEqual(checkObjective(lose), { winner: 1, reason: 'wiped' });
  const draw = arena({ config: { objective: { kind: 'eliminate' } } });
  draw.worms.forEach(w => { w.alive = false; });
  assert.equal(checkObjective(draw).winner, null);
});

test('collecting enough crates wins, and running out of rounds loses', () => {
  const match = arena({ config: { objective: { kind: 'crates', count: 2, limit: 3 } } });
  assert.equal(checkObjective(match), null);
  assert.deepEqual(objectiveStatus(match), { label: 'Collect crates', detail: '0 / 2' });
  match.teams[0].stats.crates = 2;
  assert.equal(checkObjective(match).reason, 'crates');
  const late = arena({ config: { objective: { kind: 'crates', count: 2, limit: 3 } } });
  late.round = 3;
  assert.deepEqual(checkObjective(late), { winner: 1, reason: 'out-of-time' });
});

test('surviving the set number of rounds wins', () => {
  const match = arena({ config: { objective: { kind: 'survive', rounds: 4 } } });
  match.round = 3;
  assert.equal(checkObjective(match), null);
  match.round = 4;
  assert.equal(checkObjective(match).reason, 'survived');
});

test('destroying every target wins; the shot limit loses once the last shot has resolved', () => {
  const match = arena({
    config: {
      objective: { kind: 'targets', shots: 2, limit: 9 },
      objects: [{ type: 'barrel', x: 400, target: true }, { type: 'barrel', x: 500, target: true }],
    },
  });
  assert.equal(targetsLeft(match), 2);
  assert.equal(objectiveStatus(match).detail, '2 left · shots 0 / 2');
  match.teams[0].stats.shots = 2;
  for (const phase of ['aiming', 'action', 'settling']) {
    match.turn.phase = phase;
    assert.equal(checkObjective(match), null, `not judged while the turn is ${phase}`);
  }
  match.turn.phase = 'resolution';
  assert.deepEqual(checkObjective(match), { winner: 1, reason: 'out-of-shots' });
  match.objects.forEach(o => { o.dead = true; });
  assert.equal(checkObjective(match).reason, 'targets', 'clearing the targets beats the shot limit');
});

test('defeating the boss wins even with minions standing', () => {
  const match = arena({
    config: { objective: { kind: 'boss' } },
    teams: [{ size: 1 }, { size: 2, worms: [{ name: 'Big', boss: true, hp: 200, scale: 2 }] }],
  });
  assert.equal(checkObjective(match), null);
  assert.equal(objectiveStatus(match).detail, '200 / 200');
  const boss = match.worms.find(w => w.boss);
  boss.alive = false;
  assert.deepEqual(checkObjective(match), { winner: 0, reason: 'boss' });
});

test('bonus goals track the match and settle at the end', () => {
  const match = arena({ teams: [{ size: 2 }, { size: 1 }] });
  const goals = [{ id: 'a', kind: 'noLoss', n: 0 }, { id: 'b', kind: 'turns', n: 2 }, { id: 'c', kind: 'shots', n: 1 }, { id: 'd', kind: 'health', n: 60 }, { id: 'e', kind: 'splash', n: 1 }, { id: 'f', kind: 'crates', n: 1 }];
  const states = final => Object.fromEntries(bonusStatus(match, goals, final).map(b => [b.id, b.state]));
  assert.deepEqual(states(false), { a: 'pending', b: 'pending', c: 'pending', d: 'pending', e: 'pending', f: 'pending' });
  assert.deepEqual(states(true), { a: 'ok', b: 'ok', c: 'ok', d: 'ok', e: 'failed', f: 'failed' });
  const team = match.teams[0];
  team.stats.turns = 3;
  team.stats.shots = 2;
  team.stats.splashed = 1;
  team.stats.crates = 1;
  match.worms[0].hp = 20;
  match.worms[1].hp = 20;
  assert.deepEqual(states(false), { a: 'pending', b: 'failed', c: 'failed', d: 'pending', e: 'ok', f: 'ok' });
  assert.equal(states(true).d, 'failed');
  match.worms[1].alive = false;
  assert.equal(states(false).a, 'failed');
  assert.equal(bonusStatus(match, goals)[1].label, 'Win within 2 turns');
});

test('a finished level scores stars and coins, and a loss earns nothing', () => {
  const level = levelById(1);
  const match = createMatch(levelConfig(level));
  match.worms.find(w => w.team === 1).alive = false;
  match.result = checkObjective(match);
  const outcome = evaluate(match, level);
  assert.equal(outcome.won, true);
  assert.equal(outcome.stars, 3);
  assert.equal(outcome.coins, COINS.base + COINS.bonus * 2);
  const lost = createMatch(levelConfig(level));
  lost.worms.filter(w => w.team === 0).forEach(w => { w.alive = false; });
  lost.result = checkObjective(lost);
  const loss = evaluate(lost, level);
  assert.deepEqual([loss.won, loss.stars, loss.coins], [false, 0, 0]);
  assert.ok(loss.bonuses.every(b => b.state === 'failed'));
});

test('kills add coins and a lost bonus costs a star', () => {
  const level = levelById(1);
  const match = createMatch(levelConfig(level));
  match.worms.find(w => w.team === 1).alive = false;
  match.worms.find(w => w.team === 0).alive = false;
  match.teams[0].stats.kills = 1;
  match.result = checkObjective(match);
  const outcome = evaluate(match, level);
  assert.equal(outcome.stars, 2, 'the no-loss goal failed');
  assert.equal(outcome.coins, COINS.base + COINS.bonus + COINS.kill);
});

test('applying results unlocks levels in order and pays first-clear bonuses once', () => {
  let profile = defaultProfile();
  assert.ok(isUnlocked(profile, 1) && !isUnlocked(profile, 2));
  const win = (id, stars, coins = 10) => ({ level: id, won: true, stars, coins });
  let result = applyResult(profile, win(1, 2));
  assert.equal(result.firstClear, true);
  assert.equal(result.coins, 10 + COINS.firstClear);
  assert.ok(result.improved);
  profile = result.profile;
  assert.equal(profile.coins, 30);
  assert.ok(isUnlocked(profile, 2) && !isUnlocked(profile, 3));
  result = applyResult(profile, win(1, 1));
  assert.equal(result.firstClear, false);
  assert.equal(result.coins, 10);
  assert.equal(result.improved, false);
  assert.equal(result.profile.levels[1].stars, 2, 'the best result is kept');
  assert.equal(result.profile.levels[1].clears, 2);
  result = applyResult(result.profile, { level: 2, won: false, stars: 0, coins: 0 });
  assert.equal(result.coins, 0);
  assert.equal(result.profile.levels[2].tries, 1);
  assert.ok(!isUnlocked(result.profile, 3));
  const boss = applyResult(defaultProfile(), win(5, 1));
  assert.equal(boss.coins, 10 + COINS.firstClear + COINS.firstBoss);
  assert.equal(defaultProfile().coins, 0, 'the input profile is never mutated');
});

test('progress helpers summarise stars and point to the next level', () => {
  let profile = defaultProfile();
  assert.equal(nextLevel(profile, 1), 1);
  for (let id = 1; id <= 6; id++) profile = applyResult(profile, { level: id, won: true, stars: 3, coins: 0 }).profile;
  assert.equal(totalStars(profile), 18);
  assert.equal(maxStars(), 90);
  assert.equal(nextLevel(profile, 6), 7);
  assert.equal(resumeLevel(profile), 7);
  assert.equal(nextLevel(profile, 2), 3, 'replaying a level leads to the one after it');
  assert.equal(nextLevel(profile, 9), 7, 'a locked successor falls back to the first level not cleared');
  assert.deepEqual(worldProgress(profile, 0), { stars: 15, max: 15, cleared: 5, total: 5, unlocked: true });
  assert.equal(worldProgress(profile, 1).cleared, 1);
  assert.equal(worldProgress(profile, 2).unlocked, false);
  for (let id = 7; id <= 30; id++) profile = applyResult(profile, { level: id, won: true, stars: 1, coins: 0 }).profile;
  assert.equal(nextLevel(profile, 30), null);
  assert.equal(resumeLevel(profile), 30, 'a finished campaign resumes at the last level');
  assert.equal(resumeLevel(defaultProfile()), 1);
});

test('saved profiles survive damage, old versions and blocked storage', () => {
  const store = new Map();
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  assert.deepEqual(loadProfile(storage), defaultProfile());
  const profile = applyResult(defaultProfile(), { level: 1, won: true, stars: 3, coins: 30 }).profile;
  assert.equal(saveProfile(storage, profile), true);
  assert.deepEqual(loadProfile(storage), profile);
  store.set(STORAGE_KEY, '{not json');
  assert.deepEqual(loadProfile(storage), defaultProfile());
  store.set(STORAGE_KEY, JSON.stringify({ v: 99, coins: 5000 }));
  assert.equal(loadProfile(storage).coins, 0);
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  assert.deepEqual(loadProfile(blocked), defaultProfile());
  assert.equal(saveProfile(blocked, profile), false);
  assert.deepEqual(loadProfile(null), defaultProfile());
});

test('sanitising drops anything invalid but keeps what is valid', () => {
  const messy = sanitizeProfile({
    v: 1, coins: -5, hat: 'nope', palette: 9, hats: ['wizard', 'ghost'], palettes: [3, 77],
    levels: { 1: { stars: 9, clears: 2.7 }, 99: { stars: 1 }, x: { stars: 1 }, 2: 'bad' },
    settings: { quality: 'ultra', aim: 'long', sound: 'yes', fps: true, motion: 'reduced' },
  });
  assert.equal(messy.coins, 0);
  assert.equal(messy.hat, 'bandana');
  assert.equal(messy.palette, 0);
  assert.deepEqual(messy.hats, ['bandana', 'wizard']);
  assert.deepEqual(messy.palettes, [0, 1, 3]);
  assert.deepEqual(Object.keys(messy.levels), ['1']);
  assert.deepEqual(messy.levels[1], { stars: 3, clears: 2, tries: 0 });
  assert.equal(messy.settings.quality, DEFAULT_SETTINGS.quality);
  assert.equal(messy.settings.aim, 'long');
  assert.equal(messy.settings.sound, true);
  assert.equal(messy.settings.fps, true);
  assert.equal(messy.settings.motion, 'reduced');
});

test('the wardrobe sells each item once for coins and equips only what is owned', () => {
  let profile = { ...defaultProfile(), coins: 100 };
  assert.equal(buy(profile, 'hat', 'crown'), null, 'too expensive');
  assert.equal(buy(profile, 'hat', 'bandana'), null, 'already owned');
  assert.equal(buy(profile, 'hat', 'unknown'), null);
  profile = buy(profile, 'hat', 'cowboy');
  assert.equal(profile.coins, 20);
  assert.ok(profile.hats.includes('cowboy'));
  assert.equal(equip(profile, 'hat', 'wizard'), null);
  assert.equal(equip(profile, 'hat', 'cowboy').hat, 'cowboy');
  profile = buy({ ...profile, coins: 60 }, 'palette', 4);
  assert.deepEqual(profile.palettes, [0, 1, 4]);
  assert.equal(equip(profile, 'palette', 4).palette, 4);
  assert.equal(HATS.length, 12);
  assert.equal(PALETTES.length, 6);
});

test('a scripted victory runs through the real engine: a shot sinks the lone enemy', () => {
  const match = arena({ top: 500, config: { objective: { kind: 'eliminate' } } });
  const [me, foe] = match.worms;
  me.x = 300; me.y = 490; foe.x = 330; foe.y = 490;
  foe.hp = 1;
  foe.alive = false;
  run(match, 90);
  assert.equal(match.result?.winner, 0);
  assert.equal(evaluate(match, levelById(1)).won, true);
});

test('the last shot of a limited level still explodes its barrel and wins', () => {
  const match = arena({
    config: { objective: { kind: 'targets', shots: 1, limit: 9 }, objects: [{ type: 'barrel', x: 0, target: true }] },
    teams: [{ size: 1 }, { size: 1 }],
  });
  const [me, foe] = match.worms;
  me.x = me.px = 300;
  foe.x = foe.px = 900;
  const barrel = match.objects[0];
  barrel.x = barrel.px = 380;
  run(match, 70);
  match.teams[0].ammo.shotgun = Infinity;
  match.turn.weapon = 'shotgun';
  me.aim = 0;
  me.facing = 1;
  assert.ok(fire(match, 1));
  assert.equal(match.result, null, 'a spent shot limit does not end the match while the barrel is still fizzing');
  run(match, 60 * 6);
  assert.deepEqual(match.result, { winner: 0, reason: 'targets' });
});

test('an unfired limited level is lost only after its last shot has resolved', () => {
  const match = arena({ config: { objective: { kind: 'targets', shots: 1, limit: 9 }, objects: [{ type: 'barrel', x: 0, target: true }] }, teams: [{ size: 1 }, { size: 1 }] });
  match.objects[0].x = match.objects[0].px = 1000;
  match.worms[0].x = match.worms[0].px = 300;
  run(match, 70);
  match.turn.weapon = 'rocket';
  match.worms[0].aim = 80;
  assert.ok(fire(match, 0.3));
  run(match, 60 * 12);
  assert.deepEqual(match.result, { winner: 1, reason: 'out-of-shots' });
});

test('level mines wait as long as it takes and a kill by one is nobody\'s kill', () => {
  const match = arena({ config: { objects: [{ type: 'mine', x: 900 }] }, teams: [{ size: 1 }, { size: 1 }] });
  match.worms.forEach((w, i) => { w.x = w.px = 200 + i * 100; });
  const mine = match.projectiles.find(p => p.type === 'mine');
  assert.ok(mine && mine.team === null);
  match.turn.phase = 'aiming';
  for (let i = 0; i < 60 * 20; i++) {
    match.turn.timer = 30;
    run(match, 1, hold({}));
  }
  assert.ok(match.projectiles.includes(mine) && mine.alive, 'still armed after twenty seconds');
  const victim = match.worms[1];
  victim.hp = 5;
  victim.x = victim.px = mine.x + 4;
  victim.y = victim.py = mine.y - 4;
  assert.doesNotThrow(() => run(match, 120));
  assert.equal(victim.alive, false);
  assert.equal(match.events.find(e => e.type === 'death' && e.worm === victim.id)?.by ?? null, null);
  assert.equal(match.teams[0].stats.kills + match.teams[1].stats.kills, 0);
});

test('bosses start standing on the ground, free to move', () => {
  for (const level of LEVELS.filter(l => l.boss)) {
    const match = createMatch(levelConfig(level));
    const boss = match.worms.find(w => w.boss);
    assert.ok(boss.scale > 1.8);
    assert.equal(overlaps(match.terrain, boss.x, boss.y, boss.r), false, `${level.name}: ${boss.name} starts inside the terrain`);
    assert.equal(overlaps(match.terrain, boss.x, boss.y + 2, boss.r), true, `${level.name}: ${boss.name} floats`);
  }
});

test('every level survives a minute of computers playing both sides: no exceptions, no stray numbers, turns keep moving', () => {
  for (const level of LEVELS) {
    const match = createMatch(levelConfig(level));
    const ais = match.teams.map((team, i) => createAI({ difficulty: i === 0 ? 'hard' : team.difficulty, seed: level.id * 13 + i }));
    for (let tick = 0; tick < 60 * 60 && !match.result; tick++) step(match, ais[match.turn.team].input(match, 1 / 60));
    assert.ok(match.turn.number >= 2 || match.result, `${level.name}: the first turn never ended`);
    for (const w of match.worms) {
      assert.ok(Number.isFinite(w.x) && Number.isFinite(w.y) && Number.isFinite(w.hp), `${level.name}: ${w.name} has a stray number`);
      assert.ok(!w.alive || w.y < match.waterY + 20, `${level.name}: ${w.name} is alive under the sea`);
    }
    for (const o of match.objects) assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y), `${level.name}: an object has a stray number`);
  }
});
