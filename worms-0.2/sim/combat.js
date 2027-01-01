// Damage, deaths and explosions.
import { carveCircle } from '#sim/terrain';
import { launch } from '#sim/physics';
import { WEAPONS } from '#sim/weapons';

export function pushEvent(match, event) {
  if (match.events.length < 600) match.events.push(event);
}

export function hurt(match, w, amount, info = {}) {
  if (!w.alive || amount <= 0) return 0;
  const dealt = Math.min(w.hp, Math.round(amount));
  if (dealt <= 0) return 0;
  w.hp -= dealt;
  w.hurt = 0.7;
  if (info.team !== undefined && info.team !== null) w.lastHit = { team: info.team, worm: info.worm ?? null, time: match.time };
  const attacker = info.team !== undefined && info.team !== null ? match.teams[info.team] : null;
  const victim = match.teams[w.team];
  victim.stats.taken += dealt;
  if (attacker && attacker !== victim) attacker.stats.dealt += dealt;
  pushEvent(match, { type: 'damage', worm: w.id, team: w.team, amount: dealt, x: w.x, y: w.y, cause: info.cause || 'blast' });
  if (w.hp <= 0) kill(match, w, info.cause || 'blast');
  return dealt;
}

export function kill(match, w, cause) {
  if (!w.alive) return;
  w.alive = false;
  w.hp = 0;
  w.cause = cause;
  w.diedAt = match.time;
  const victim = match.teams[w.team];
  const killer = w.lastHit && w.lastHit.team !== w.team && match.time - w.lastHit.time < 8 ? match.teams[w.lastHit.team] : null;
  const byEnemy = Boolean(killer);
  if (killer) killer.stats.kills++;
  if (cause === 'water') victim.stats.drowned++;
  if (cause === 'water' && killer) killer.stats.splashed++;
  pushEvent(match, { type: 'death', worm: w.id, team: w.team, cause, x: w.x, y: w.y, by: killer ? w.lastHit.team : null });
  if (cause !== 'water' && cause !== 'edge') {
    match.graves.push({ id: match.nextId++, worm: w.id, team: w.team, name: w.name, x: w.x, y: w.y, px: w.x, py: w.y, vx: 0, vy: 0, r: 7, age: 0 });
  }
}

// One blast: carves the terrain, hurts and shoves wormlings, and sets off barrels and mines.
export function explode(match, x, y, blast, source = {}) {
  const { radius, damage, push = 300 } = blast;
  if (!blast.noCarve) {
    carveCircle(match.terrain, x, y, radius * 0.92, {
      rough: blast.rough ?? 0.07, scorch: blast.scorch ?? Math.min(9, 3 + radius * 0.07), seed: match.rng.int(1 << 30),
    });
  }
  for (const w of match.worms) {
    if (!w.alive) continue;
    const dx = w.x - x;
    const dy = w.y - y;
    const distance = Math.hypot(dx, dy);
    const reach = radius + w.r;
    if (distance >= reach) continue;
    const strength = 1 - distance / reach;
    hurt(match, w, Math.max(1, damage * strength), { team: source.team, worm: source.worm, cause: 'blast' });
    if (w.alive) {
      const nx = distance > 0.01 ? dx / distance : 0;
      const ny = distance > 0.01 ? dy / distance : -1;
      const resist = 1 / (w.resist ?? 1);
      launch(w, nx * push * strength * resist, (ny * push * strength - push * 0.28 * strength) * resist);
    }
  }
  for (const o of match.objects) {
    if (o.dead) continue;
    const dx = o.x - x;
    const dy = o.y - y;
    const distance = Math.hypot(dx, dy);
    const reach = radius + o.r;
    if (distance >= reach) continue;
    const strength = 1 - distance / reach;
    o.vx += (distance > 0.01 ? dx / distance : 0) * push * 0.6 * strength;
    o.vy += ((distance > 0.01 ? dy / distance : -1) * push * 0.6 - push * 0.2) * strength;
    o.grounded = false;
    if (o.type === 'barrel') {
      o.hp -= damage * strength * 1.4;
      if (o.hp <= 0 && !o.fuse) o.fuse = 0.12 + match.rng.next() * 0.12;
    } else if (o.type === 'crate' && damage * strength > 28) o.fall = true;
  }
  for (const p of match.projectiles) {
    if (p.type !== 'mine' && p.type !== 'dynamite') continue;
    const distance = Math.hypot(p.x - x, p.y - y);
    if (distance >= radius + p.r) continue;
    const strength = 1 - distance / (radius + p.r);
    p.vx += ((p.x - x) / (distance || 1)) * push * 0.4 * strength;
    p.vy += ((p.y - y) / (distance || 1)) * push * 0.4 * strength - push * 0.2 * strength;
    if (p.type === 'mine' && p.trigger === null && strength > 0.25) p.trigger = 0.2;
  }
  pushEvent(match, { type: 'explosion', x, y, radius, power: damage, kind: source.kind || 'blast' });
}

// Straight-line shot: stops at the first terrain cell, wormling or barrel.
export function traceShot(match, shooter, angle, range) {
  const radians = (angle * Math.PI) / 180;
  const dx = shooter.facing * Math.cos(radians);
  const dy = -Math.sin(radians);
  const startX = shooter.x + dx * (shooter.r + 2);
  const startY = shooter.y + dy * (shooter.r + 2);
  let x = startX;
  let y = startY;
  for (let d = 0; d <= range; d += 2) {
    x = startX + dx * d;
    y = startY + dy * d;
    if (x < 0 || x >= match.terrain.w || y >= match.waterY) break;
    if (y >= 0 && match.terrain.cells[(y | 0) * match.terrain.w + (x | 0)] !== 0) break;
    for (const w of match.worms) {
      if (w.alive && w !== shooter && Math.hypot(w.x - x, w.y - y) < w.r + 1.5) return { startX, startY, x, y, dx, dy, worm: w, object: null };
    }
    for (const o of match.objects) {
      if (!o.dead && o.type === 'barrel' && Math.hypot(o.x - x, o.y - y) < o.r + 1) return { startX, startY, x, y, dx, dy, worm: null, object: o };
    }
  }
  return { startX, startY, x, y, dx, dy, worm: null, object: null };
}

export function meleeTargets(match, shooter, reach) {
  const list = [];
  for (const w of match.worms) {
    if (!w.alive || w === shooter) continue;
    const dx = (w.x - shooter.x) * shooter.facing;
    const dy = w.y - shooter.y;
    if (dx > -4 && dx < reach + w.r && Math.abs(dy) < shooter.r + w.r) list.push(w);
  }
  return list;
}

export function blastOf(id) {
  return WEAPONS[id]?.blast;
}
