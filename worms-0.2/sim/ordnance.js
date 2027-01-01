// Projectiles and other placed ordnance: creation, per-tick movement and what happens when they finish.
import { explode, pushEvent } from '#sim/combat';
import { moveBody, stepWorm } from '#sim/physics';
import { WEAPONS, shotSpeed } from '#sim/weapons';

export const WIND_ACCEL = 9;

const direction = (facing, angle) => {
  const radians = (angle * Math.PI) / 180;
  return { x: facing * Math.cos(radians), y: -Math.sin(radians) };
};

function base(match, type, weapon, owner, props) {
  return {
    id: match.nextId++, type, weapon, owner: owner.id, team: owner.team,
    x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: 3, age: 0, wait: 0, fuse: null, trigger: null, arm: 0,
    rot: 0, spin: 0, grounded: false, alive: true, silent: false, ...props,
  };
}

export function makeShot(match, worm, weaponId, { angle, power, fuse }) {
  const def = WEAPONS[weaponId];
  const dir = direction(worm.facing, angle);
  const speed = shotSpeed(def, power);
  const p = base(match, weaponId === 'cluster' ? 'cluster' : weaponId, weaponId, worm, {
    x: worm.x + dir.x * (worm.r + 7), y: worm.y + dir.y * (worm.r + 7), vx: dir.x * speed, vy: dir.y * speed,
  });
  p.px = p.x;
  p.py = p.y;
  if (weaponId === 'rocket') p.r = 3;
  else {
    p.r = 4;
    p.fuse = fuse ?? def.fuse[2];
    p.spin = worm.facing * (6 + power * 8);
  }
  return p;
}

export function makeDrop(match, worm, weaponId, fuse) {
  const def = WEAPONS[weaponId];
  const p = base(match, weaponId, weaponId, worm, {
    x: worm.x + worm.facing * (worm.r + 2), y: worm.y + 2, vx: worm.facing * 26, vy: -40, r: weaponId === 'mine' ? 5 : 6,
  });
  p.px = p.x;
  p.py = p.y;
  if (weaponId === 'dynamite') p.fuse = fuse ?? def.fuse[2];
  else p.arm = def.arm;
  return p;
}

export function makeSeeker(match, worm, angle, target) {
  const def = WEAPONS.seeker;
  const dir = direction(worm.facing, Math.max(25, angle));
  const p = base(match, 'seeker', 'seeker', worm, {
    x: worm.x + dir.x * (worm.r + 7), y: worm.y + dir.y * (worm.r + 7), vx: dir.x * def.speed * 0.8, vy: dir.y * def.speed * 0.8, r: 3,
  });
  p.px = p.x;
  p.py = p.y;
  p.target = { x: target.x, y: target.y };
  return p;
}

export function makeAirstrike(match, worm, target) {
  const def = WEAPONS.airstrike;
  const bombs = [];
  const side = target.x < match.terrain.w / 2 ? 1 : -1;
  for (let i = 0; i < def.bombs; i++) {
    const offset = (i - (def.bombs - 1) / 2) * def.spacing * side;
    const p = base(match, 'airbomb', 'airstrike', worm, { x: target.x + offset - side * 60, y: -260, r: 4, wait: 0.55 + i * 0.2, vx: side * 60 });
    p.px = p.x;
    p.py = p.y;
    bombs.push(p);
  }
  pushEvent(match, { type: 'airstrike', x: target.x, side, y: -260, time: 0.55 + def.bombs * 0.2, from: target.x - side * 480, to: target.x + side * 480 });
  return bombs;
}

export function makeBison(match, worm) {
  const def = WEAPONS.bison;
  const p = base(match, 'bison', 'bison', worm, {
    x: worm.x + worm.facing * (worm.r + 8), y: worm.y, r: 9, facing: worm.facing, alive: true, hurt: 0, scale: 1, walkPhase: 0,
    walkSpeed: def.speed, state: 'idle', stuck: 0,
  });
  p.px = p.x;
  p.py = p.y;
  return p;
}

function touchesWorm(match, p, grace = 0) {
  for (const w of match.worms) {
    if (!w.alive || (w.id === p.owner && p.age < grace)) continue;
    if (Math.hypot(w.x - p.x, w.y - p.y) < w.r + p.r + 0.5) return w;
  }
  return null;
}

function touchesBarrel(match, p) {
  for (const o of match.objects) {
    if (!o.dead && o.type === 'barrel' && Math.hypot(o.x - p.x, o.y - p.y) < o.r + p.r) return o;
  }
  return null;
}

function bounce(match, p, speed) {
  if (!p.silent && speed > 70 && match.time - (p.lastBounce ?? -1) > 0.12) {
    p.lastBounce = match.time;
    pushEvent(match, { type: 'bounce', x: p.x, y: p.y, speed, weapon: p.weapon });
  }
}

// Advances one projectile. Returns null while it flies, otherwise 'explode', 'split' or 'remove'.
export function stepProjectile(match, p, dt) {
  if (p.wait > 0) {
    p.wait -= dt;
    return null;
  }
  p.px = p.x;
  p.py = p.y;
  p.age += dt;
  p.rot += p.spin * dt;
  const def = WEAPONS[p.weapon];
  const world = match.terrain;
  let result = null;
  switch (p.type) {
    case 'rocket': {
      p.vx += match.wind * WIND_ACCEL * dt;
      const move = moveBody(match, p, dt, { gravity: def.gravity, maxStep: 2 });
      if (move.hit || touchesWorm(match, p, 0.22) || touchesBarrel(match, p)) result = 'explode';
      break;
    }
    case 'grenade':
    case 'cluster': {
      const move = moveBody(match, p, dt, { gravity: def.gravity, restitution: def.restitution, friction: 2.4, minBounce: 28 });
      if (move.hit) bounce(match, p, move.speed);
      p.fuse -= dt;
      if (p.fuse <= 0) result = p.type === 'cluster' ? 'split' : 'explode';
      break;
    }
    case 'bomblet': {
      const move = moveBody(match, p, dt, { restitution: 0.3, friction: 3, minBounce: 30 });
      p.fuse -= dt;
      if ((move.hit && p.age > 0.12) || touchesWorm(match, p, 0.2) || touchesBarrel(match, p) || p.fuse <= 0) result = 'explode';
      break;
    }
    case 'dynamite': {
      moveBody(match, p, dt, { restitution: 0.08, friction: 9, minBounce: 40 });
      p.fuse -= dt;
      if (p.fuse <= 0) result = 'explode';
      break;
    }
    case 'mine': {
      const move = moveBody(match, p, dt, { restitution: 0.05, friction: 10, minBounce: 50 });
      p.grounded = move.grounded || p.grounded;
      if (p.arm > 0) p.arm = Math.max(0, p.arm - dt);
      else if (p.trigger === null) {
        for (const w of match.worms) {
          if (w.alive && Math.hypot(w.x - p.x, w.y - p.y) < (def?.trigger ?? 26) + w.r) {
            p.trigger = def?.delay ?? 0.7;
            if (!p.silent) pushEvent(match, { type: 'mineTrigger', x: p.x, y: p.y });
            break;
          }
        }
      } else {
        p.trigger -= dt;
        if (p.trigger <= 0) result = 'explode';
      }
      break;
    }
    case 'seeker': {
      const current = Math.atan2(p.vy, p.vx);
      let diff = Math.atan2(p.target.y - p.y, p.target.x - p.x) - current;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const limit = def.turn * dt;
      const angle = current + Math.max(-limit, Math.min(limit, diff));
      p.vx = Math.cos(angle) * def.speed + match.wind * 2;
      p.vy = Math.sin(angle) * def.speed;
      const move = moveBody(match, p, dt, { gravity: 0, maxStep: 2 });
      if (move.hit || touchesWorm(match, p, 0.3) || touchesBarrel(match, p) || Math.hypot(p.target.x - p.x, p.target.y - p.y) < 9 || p.age > 9) result = 'explode';
      break;
    }
    case 'airbomb': {
      p.vx += match.wind * WIND_ACCEL * 0.5 * dt;
      p.vx *= Math.exp(-0.9 * dt);
      const move = moveBody(match, p, dt, { gravity: 1, maxStep: 3 });
      if ((move.hit && p.y > 0) || touchesWorm(match, p) || touchesBarrel(match, p)) result = 'explode';
      break;
    }
    case 'bison': {
      stepWorm(match, p, { left: p.facing < 0, right: p.facing > 0 }, dt, {});
      p.stuck = Math.abs(p.x - p.px) < (def.speed * dt) * 0.3 && p.grounded ? p.stuck + dt : 0;
      const victim = touchesWorm(match, p, 0.6);
      if (victim || touchesBarrel(match, p) || p.stuck > 0.18 || p.age >= def.life) result = 'explode';
      break;
    }
    default:
      result = 'remove';
  }
  if (result) return result;
  if (p.y > match.waterY + 6 && p.type !== 'mine') {
    if (!p.silent) pushEvent(match, { type: 'splash', x: p.x, y: match.waterY, size: 0.6 });
    return 'remove';
  }
  if (p.x < -500 || p.x > world.w + 500 || p.y < -2600 || (p.age > 14 && p.type !== 'mine')) return 'remove';
  return null;
}

// Applies the end of a projectile's life to the match.
export function finishProjectile(match, p, outcome) {
  p.alive = false;
  if (outcome === 'remove') return;
  const owner = { team: p.team, worm: p.owner, kind: p.weapon };
  if (outcome === 'split') {
    const def = WEAPONS.cluster;
    pushEvent(match, { type: 'burst', x: p.x, y: p.y });
    for (let i = 0; i < def.bomblets; i++) {
      const spread = (i - (def.bomblets - 1) / 2) / ((def.bomblets - 1) / 2);
      const bomblet = base(match, 'bomblet', 'cluster', { id: p.owner, team: p.team }, {
        x: p.x, y: p.y - 4, vx: spread * 110 + p.vx * 0.3, vy: -120 - match.rng.next() * 80, r: 3, fuse: 3, spin: spread * 9,
      });
      bomblet.px = bomblet.x;
      bomblet.py = bomblet.y;
      bomblet.blast = def.blast;
      match.projectiles.push(bomblet);
    }
    return;
  }
  const blast = p.blast ?? WEAPONS[p.weapon].blast;
  explode(match, p.x, p.y, blast, owner);
}

// Runs a shot ahead of time without changing the match. Used by the computer opponent.
export function simulateShot(match, worm, weaponId, { angle, power, fuse, facing = worm.facing }) {
  const shooter = facing === worm.facing ? worm : { ...worm, facing };
  const p = makeShot(match, shooter, weaponId, { angle, power, fuse });
  p.silent = true;
  p.owner = worm.id;
  const start = match.time;
  let outcome = null;
  for (let i = 0; i < 900 && !outcome; i++) outcome = stepProjectile(match, p, 1 / 60);
  return { outcome, x: p.x, y: p.y, time: p.age, start };
}
