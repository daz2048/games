import assert from 'node:assert/strict';
import test from 'node:test';
import { ARSENALS, WEAPONS, WEAPON_IDS } from '../sim/weapons.js';
import { TURN } from '../sim/constants.js';
import { fire, neutralInput, step } from '../sim/match.js';
import { fillRect, solidAt, surfaceBelow } from '../sim/terrain.js';
import { arena, hold, run } from './helpers.js';

const everything = { size: 1, arsenal: ARSENALS.everything };

function armed(options = {}) {
  const match = arena({ teams: [everything, { size: 1, arsenal: ARSENALS.everything }], ...options });
  run(match, Math.ceil(TURN.ready * 60) + 2);
  const w = match.worms[match.turn.worm];
  return { match, w, foe: match.worms[1 - match.turn.worm] };
}

function stand(match, worm, x) {
  worm.x = worm.px = x;
  worm.y = worm.py = surfaceBelow(match.terrain, x, 0) - worm.r - 1;
  worm.vx = worm.vy = 0;
  worm.grounded = true;
}

const pick = (match, weapon) => {
  step(match, hold({ select: weapon }));
  assert.equal(match.turn.weapon, weapon);
};

const explosions = match => match.events.filter(e => e.type === 'explosion');

function until(match, predicate, limit = 60 * 20) {
  for (let i = 0; i < limit; i++) {
    if (predicate(match)) return i;
    step(match, neutralInput());
  }
  throw new Error('condition was not reached');
}

test('every tool has the data the interface and the computer need', () => {
  for (const id of WEAPON_IDS) {
    const def = WEAPONS[id];
    assert.equal(def.id, id);
    assert.ok(def.name && def.note && ['charge', 'instant', 'drop', 'target'].includes(def.mode), id);
    if (def.attack && def.blast) assert.ok(def.blast.radius > 10 && def.blast.damage > 0, id);
  }
  assert.equal(new Set(WEAPON_IDS.map(id => WEAPONS[id].order)).size, WEAPON_IDS.length);
  for (const preset of Object.values(ARSENALS)) for (const id of Object.keys(preset)) assert.ok(WEAPONS[id], id);
});

test('rockets fly further with more charge and are bent by wind', () => {
  const range = (power, wind = 0) => {
    const { match, w } = armed({ world: { windFixed: wind } });
    stand(match, w, 300);
    w.aim = 40;
    w.facing = 1;
    match.wind = wind;
    const shot = match;
    const before = shot.projectiles.length;
    assert.equal(fire(shot, power), true);
    assert.equal(shot.projectiles.length, before + 1);
    until(shot, m => explosions(m).length > 0);
    return explosions(shot)[0].x - 300;
  };
  assert.ok(range(0.3) < range(0.4));
  assert.ok(range(0.4) < range(0.5));
  assert.ok(range(0.4, 4) > range(0.4, 0) + 40);
  assert.ok(range(0.4, -4) < range(0.4, 0) - 40);
});

test('grenades bounce and burst when their fuse runs out, and the fuse can be set', () => {
  const { match, w } = armed();
  stand(match, w, 300);
  pick(match, 'grenade');
  step(match, hold({ fuse: -1 }));
  step(match, hold({ fuse: -1 }));
  assert.equal(match.turn.fuse, 1);
  step(match, hold({ fuse: 1 }));
  assert.equal(match.turn.fuse, 2);
  w.aim = 30;
  fire(match, 0.5);
  const start = match.time;
  const bounced = [];
  while (!explosions(match).length) {
    step(match, neutralInput());
    for (const e of match.events) if (e.type === 'bounce') bounced.push(e);
    assert.ok(match.time - start < 4);
  }
  assert.ok(Math.abs(match.time - start - 2) < 0.1, `exploded after ${match.time - start}`);
  assert.ok(bounced.length >= 1);
  assert.ok(explosions(match)[0].radius === WEAPONS.grenade.blast.radius);
});

test('a seed bomb splits into bomblets that each explode', () => {
  const { match, w } = armed();
  stand(match, w, 300);
  pick(match, 'cluster');
  step(match, hold({ fuse: -1 }));
  step(match, hold({ fuse: -1 }));
  w.aim = 50;
  fire(match, 0.5);
  until(match, m => m.events.some(e => e.type === 'burst'));
  assert.equal(match.projectiles.filter(p => p.type === 'bomblet').length, 5);
  until(match, m => m.projectiles.length === 0);
  assert.equal(explosions(match).length, 5);
  assert.ok(explosions(match).every(e => e.radius === WEAPONS.cluster.blast.radius));
});

test('the scatter gun fires two shots, hurts the first thing in line and leaves the ground alone', () => {
  const { match, w, foe } = armed();
  stand(match, w, 300);
  stand(match, foe, 380);
  const bystander = foe;
  w.facing = 1;
  w.aim = 0;
  pick(match, 'shotgun');
  const solid = match.terrain.version;
  step(match, hold({ charge: true }));
  assert.equal(bystander.hp, 75);
  assert.equal(match.turn.phase, 'aiming', 'second shot still to come');
  assert.equal(match.terrain.version, solid);
  step(match, neutralInput());
  step(match, hold({ charge: true }));
  assert.equal(bystander.hp, 75, 'cooldown blocks an instant second shot');
  run(match, 30);
  step(match, hold({ charge: true }));
  assert.equal(bystander.hp, 50);
  assert.equal(match.turn.phase, 'action');
  assert.equal(match.teams[match.turn.team].ammo.shotgun, Infinity);
});

test('the scatter gun is stopped by a wall', () => {
  const { match, w, foe } = armed({ extra: t => fillRect(t, 340, 300, 346, 500) });
  stand(match, w, 300);
  stand(match, foe, 400);
  w.facing = 1;
  w.aim = 0;
  pick(match, 'shotgun');
  step(match, hold({ charge: true }));
  assert.equal(foe.hp, 100);
});

test('a keg is dropped at the feet, burns for its fuse and then blows a big hole', () => {
  const { match, w, foe } = armed();
  stand(match, w, 600);
  stand(match, foe, 760);
  pick(match, 'dynamite');
  step(match, hold({ charge: true }));
  assert.equal(match.turn.phase, 'action');
  const keg = match.projectiles[0];
  assert.equal(keg.type, 'dynamite');
  const start = match.time;
  until(match, m => explosions(m).length > 0);
  assert.ok(Math.abs(match.time - start - 4) < 0.1, `fuse was ${match.time - start}`);
  assert.equal(explosions(match)[0].radius, 92);
  assert.equal(match.turn.team, 0);
  until(match, m => m.turn.team === 1);
});

test('a mine waits to arm, ignores nobody once armed and goes off after its delay', () => {
  const { match, w, foe } = armed();
  stand(match, w, 300);
  stand(match, foe, 700);
  pick(match, 'mine');
  step(match, hold({ charge: true }));
  const mine = match.projectiles[0];
  stand(match, w, 200);
  run(match, 200);
  assert.equal(mine.trigger, null, 'nobody near yet');
  assert.equal(match.projectiles.length, 1);
  assert.equal(explosions(match).length, 0);
  foe.x = mine.x + 10;
  foe.y = mine.y;
  foe.px = foe.x;
  foe.py = foe.y;
  run(match, 2);
  assert.ok(mine.trigger > 0);
  until(match, m => explosions(m).length > 0);
  assert.ok(foe.hp < 100);
});

test('a mine that is still arming does not trigger', () => {
  const { match, w, foe } = armed();
  stand(match, w, 300);
  stand(match, foe, 340);
  pick(match, 'mine');
  step(match, hold({ charge: true }));
  const mine = match.projectiles[0];
  foe.x = mine.x + 5;
  foe.y = mine.y;
  run(match, 40);
  assert.equal(mine.trigger, null);
});

test('the seeker missile curves towards the marked spot', () => {
  const { match, w } = armed();
  stand(match, w, 200);
  w.facing = 1;
  w.aim = 45;
  pick(match, 'seeker');
  assert.equal(fire(match, 1), false, 'needs a target first');
  step(match, hold({ target: { x: 700, y: 330 } }));
  assert.deepEqual(match.turn.target, { x: 700, y: 330 });
  step(match, hold({ charge: true }));
  assert.equal(match.projectiles[0].type, 'seeker');
  until(match, m => explosions(m).length > 0);
  const e = explosions(match)[0];
  assert.ok(Math.hypot(e.x - 700, e.y - 330) < 25, `hit ${e.x},${e.y}`);
});

test('a stork raid drops five bombs along a line around the target', () => {
  const { match, w } = armed();
  stand(match, w, 200);
  pick(match, 'airstrike');
  step(match, hold({ target: { x: 800, y: 480 } }));
  assert.equal(match.turn.phase, 'action');
  assert.equal(match.projectiles.length, 5);
  until(match, m => m.projectiles.length === 0);
  const hits = explosions(match);
  assert.equal(hits.length, 5);
  const xs = hits.map(h => h.x).sort((a, b) => a - b);
  assert.ok(xs[4] - xs[0] > 120 && xs[4] - xs[0] < 260);
  assert.ok(xs[0] > 650 && xs[4] < 950);
});

test('the bison charge runs along the ground and explodes on a wormling', () => {
  const { match, w, foe } = armed();
  stand(match, w, 300);
  stand(match, foe, 560);
  w.facing = 1;
  pick(match, 'bison');
  step(match, hold({ charge: true }));
  assert.equal(match.projectiles[0].type, 'bison');
  until(match, m => explosions(m).length > 0);
  assert.ok(foe.hp < 70, `foe hp ${foe.hp}`);
  const e = explosions(match)[0];
  assert.ok(e.x > 500 && e.x < 600);
});

test('the bison explodes against a wall it cannot climb', () => {
  const { match, w } = armed({ extra: t => fillRect(t, 480, 300, 520, 500) });
  stand(match, w, 300);
  w.facing = 1;
  pick(match, 'bison');
  step(match, hold({ charge: true }));
  until(match, m => explosions(m).length > 0);
  assert.ok(explosions(match)[0].x < 490);
});

test('the haymaker punches a nearby wormling skywards and misses distant ones', () => {
  const { match, w, foe } = armed();
  stand(match, w, 300);
  stand(match, foe, 326);
  w.facing = 1;
  pick(match, 'haymaker');
  step(match, hold({ charge: true }));
  assert.equal(foe.hp, 85);
  assert.ok(foe.vy < -150 && foe.vx > 100);
  const far = armed();
  stand(far.match, far.w, 300);
  stand(far.match, far.foe, 400);
  far.w.facing = 1;
  pick(far.match, 'haymaker');
  step(far.match, hold({ charge: true }));
  assert.equal(far.foe.hp, 100);
});

test('the drill digs a tunnel along the aim and does not use up the turn', () => {
  const { match, w } = armed({ extra: t => fillRect(t, 340, 380, 560, 500) });
  stand(match, w, 330);
  w.facing = 1;
  w.aim = 0;
  const x = 380;
  const y = w.y;
  assert.equal(solidAt(match.terrain, x, y), true);
  pick(match, 'drill');
  step(match, hold({ charge: true }));
  assert.equal(solidAt(match.terrain, x, y), false);
  assert.equal(solidAt(match.terrain, 440, y), false);
  assert.equal(solidAt(match.terrain, 500, y), true);
  assert.equal(match.turn.phase, 'aiming');
  assert.equal(match.teams[match.turn.team].ammo.drill, 2);
});

test('planks bridge gaps within reach and refuse to be placed too far away', () => {
  const { match, w } = armed({ extra: t => fillRect(t, 520, 400, 760, 500) });
  stand(match, w, 300);
  w.aim = 0;
  const gapY = 440;
  pick(match, 'plank');
  assert.equal(solidAt(match.terrain, 410, gapY), false);
  step(match, hold({ target: { x: 410, y: gapY } }));
  assert.equal(solidAt(match.terrain, 410, gapY), true);
  assert.equal(solidAt(match.terrain, 385, gapY), true);
  assert.equal(match.turn.phase, 'aiming');
  const before = match.terrain.version;
  step(match, hold({ target: { x: 700, y: 300 } }));
  assert.equal(match.terrain.version, before);
});

test('warp teleports to a free spot, refuses solid ground and ends the turn', () => {
  const { match, w } = armed();
  stand(match, w, 300);
  pick(match, 'warp');
  step(match, hold({ target: { x: 600, y: 520 } }));
  assert.equal(match.turn.phase, 'aiming', 'inside the ground is refused');
  step(match, hold({ target: { x: 600, y: 420 } }));
  assert.ok(Math.abs(w.x - 600) < 5);
  assert.equal(match.turn.phase, 'settling');
  assert.ok(match.events.some(e => e.type === 'warp'));
});

test('limited tools run out', () => {
  const { match, w } = armed();
  stand(match, w, 300);
  pick(match, 'seeker');
  match.teams[match.turn.team].ammo.seeker = 1;
  step(match, hold({ target: { x: 600, y: 400 } }));
  step(match, hold({ charge: true }));
  assert.equal(match.teams[match.turn.team].ammo.seeker, 0);
  until(match, m => m.turn.number === 2);
  assert.equal(match.teams[0].ammo.seeker, 0);
});
