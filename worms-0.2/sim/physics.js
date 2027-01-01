// Shared movement for everything that falls: wormlings, projectiles, crates and barrels.
import { GRAVITY, TERMINAL_SPEED, WORM } from '#sim/constants';
import { contact, overlaps } from '#sim/terrain';

const probe = { nx: 0, ny: -1, count: 0 };
const outcome = { hit: false, speed: 0, nx: 0, ny: -1, grounded: false };

// Lifts a body that ended up inside terrain (a plank placed over it, for instance).
export function unstick(terrain, b) {
  if (!overlaps(terrain, b.x, b.y, b.r)) return true;
  for (let i = 0; i < 24; i++) {
    contact(terrain, b.x, b.y, b.r, probe);
    b.x += probe.nx;
    b.y += probe.ny;
    if (!overlaps(terrain, b.x, b.y, b.r)) return true;
  }
  for (let up = 1; up <= 48; up++) {
    if (!overlaps(terrain, b.x, b.y - up, b.r)) {
      b.y -= up;
      return true;
    }
  }
  return false;
}

// Integrates a body for one tick with sub-stepped terrain collision. The returned object is reused.
export function moveBody(match, b, dt, o = {}) {
  const terrain = match.terrain;
  outcome.hit = false;
  outcome.speed = 0;
  outcome.nx = 0;
  outcome.ny = -1;
  outcome.grounded = false;
  unstick(terrain, b);
  b.vy = Math.min(TERMINAL_SPEED, b.vy + GRAVITY * match.world.gravity * (o.gravity ?? 1) * dt);
  if (o.accelX) b.vx += o.accelX * dt;
  if (o.drag) b.vx *= Math.exp(-o.drag * dt);
  const distance = Math.hypot(b.vx, b.vy) * dt;
  const steps = Math.max(1, Math.ceil(distance / (o.maxStep ?? 1.5)));
  const sdt = dt / steps;
  for (let i = 0; i < steps; i++) {
    const nx = b.x + b.vx * sdt;
    const ny = b.y + b.vy * sdt;
    if (!overlaps(terrain, nx, ny, b.r)) {
      b.x = nx;
      b.y = ny;
      continue;
    }
    contact(terrain, nx, ny, b.r, probe);
    let px = nx;
    let py = ny;
    let normalX = probe.nx;
    let normalY = probe.ny;
    for (let k = 0; k < 18 && overlaps(terrain, px, py, b.r); k++) {
      px += normalX * 0.7;
      py += normalY * 0.7;
      if (k % 4 === 3) {
        contact(terrain, px, py, b.r, probe);
        if (probe.count) {
          normalX = probe.nx;
          normalY = probe.ny;
        }
      }
    }
    if (overlaps(terrain, px, py, b.r)) {
      px = b.x;
      py = b.y;
    }
    b.x = px;
    b.y = py;
    const vn = b.vx * normalX + b.vy * normalY;
    if (vn < 0) {
      const impact = -vn;
      outcome.hit = true;
      outcome.speed = Math.max(outcome.speed, impact);
      outcome.nx = normalX;
      outcome.ny = normalY;
      const bounce = impact > (o.minBounce ?? 40) ? (o.restitution ?? 0.3) : 0;
      b.vx -= (1 + bounce) * vn * normalX;
      b.vy -= (1 + bounce) * vn * normalY;
      const tx = -normalY;
      const ty = normalX;
      const along = b.vx * tx + b.vy * ty;
      const damp = 1 - Math.exp(-(o.friction ?? 4) * sdt);
      b.vx -= along * damp * tx;
      b.vy -= along * damp * ty;
    }
    if (outcome.hit && normalY < -0.5) outcome.grounded = true;
  }
  return outcome;
}

const clampMagnitude = (value, limit) => Math.max(-limit, Math.min(limit, value));

// Wormling on the ground: walks over bumps and slopes, follows the surface down and steps off ledges.
function walk(match, w, input, dt, hooks) {
  const terrain = match.terrain;
  const ice = match.world.friction;
  const dir = input ? (input.right ? 1 : 0) - (input.left ? 1 : 0) : 0;
  if (dir) w.facing = dir;
  const speed = (w.walkSpeed ?? WORM.walkSpeed) / Math.sqrt(w.scale ?? 1);
  const target = dir * speed;
  const accel = (dir ? 760 : 940 * (ice < 1 ? 0.45 : 1)) * ice;
  if (w.vx < target) w.vx = Math.min(target, w.vx + accel * dt);
  else if (w.vx > target) w.vx = Math.max(target, w.vx - accel * dt);
  if (input && (input.jump || input.hop) && w.vy >= 0) {
    w.grounded = false;
    if (input.hop) {
      w.vy = -WORM.hopSpeed;
      w.vx = -w.facing * WORM.hopBack;
    } else {
      w.vy = -WORM.jumpSpeed;
      w.vx = clampMagnitude(w.vx * 0.4 + w.facing * WORM.jumpForward, 140);
    }
    w.state = 'jump';
    hooks.sound?.('jump', w);
    return;
  }
  const dx = w.vx * dt;
  const steps = Math.max(1, Math.ceil(Math.abs(dx)));
  const stride = dx / steps;
  let moved = false;
  for (let i = 0; i < steps && stride; i++) {
    const nx = w.x + stride;
    const maxUp = Math.ceil(Math.abs(stride) * WORM.stepPerUnit) + 1;
    let ok = false;
    for (let up = 0; up <= maxUp; up++) {
      if (!overlaps(terrain, nx, w.y - up, w.r)) {
        w.x = nx;
        w.y -= up;
        ok = true;
        break;
      }
    }
    if (!ok) {
      w.vx = 0;
      break;
    }
    moved = true;
    let drop = 0;
    while (drop < WORM.maxDrop && !overlaps(terrain, w.x, w.y + 1, w.r)) {
      w.y += 1;
      drop++;
    }
    if (!overlaps(terrain, w.x, w.y + 1, w.r)) {
      w.grounded = false;
      w.state = 'fall';
      return;
    }
  }
  if (!moved && !overlaps(terrain, w.x, w.y + 1, w.r)) {
    let drop = 0;
    while (drop < WORM.maxDrop && !overlaps(terrain, w.x, w.y + 1, w.r)) {
      w.y += 1;
      drop++;
    }
    if (!overlaps(terrain, w.x, w.y + 1, w.r)) {
      w.grounded = false;
      w.state = 'fall';
      return;
    }
  }
  w.vy = 0;
  w.state = Math.abs(w.vx) > 6 ? 'walk' : 'idle';
  w.walkPhase += Math.abs(w.vx) * dt * 0.09;
}

function fly(match, w, dt, hooks) {
  const result = moveBody(match, w, dt, { drag: WORM.airDrag, restitution: WORM.restitution, friction: 5, minBounce: 70 });
  if (result.hit) {
    if (result.speed > WORM.fallThreshold) hooks.fall?.(w, result.speed);
    else if (result.speed > 120) hooks.sound?.('thud', w);
    if (result.grounded && Math.abs(w.vy) < 30) {
      w.grounded = true;
      w.vy = 0;
      w.state = 'idle';
    }
  }
  if (!w.grounded) w.state = w.vy < 0 ? (w.state === 'tumble' ? 'tumble' : 'jump') : (w.state === 'tumble' ? 'tumble' : 'fall');
}

export function stepWorm(match, w, input, dt, hooks = {}) {
  if (!w.alive) return;
  w.px = w.x;
  w.py = w.y;
  w.hurt = Math.max(0, w.hurt - dt);
  if (overlaps(match.terrain, w.x, w.y, w.r) && unstick(match.terrain, w)) w.grounded = false;
  if (w.grounded) walk(match, w, input, dt, hooks);
  else fly(match, w, dt, hooks);
}

// Used when something shoves a wormling: leaves the ground and tumbles until it lands.
export function launch(w, vx, vy) {
  w.vx += vx;
  w.vy += vy;
  if (vy < -20 || Math.abs(vx) > 60) {
    w.grounded = false;
    w.state = 'tumble';
  }
}
