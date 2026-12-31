// The computer opponent. It plans with the simulation's own projectile stepper, then plays the plan
// through the same input object a person uses: it walks, switches tool, aims, charges and fires.
import { createRng } from './rng.js';
import { WEAPONS } from './weapons.js';
import { activeWorm, ammoFor, neutralInput } from './match.js';
import { traceShot } from './combat.js';
import { simulateShot } from './ordnance.js';

export const DIFFICULTIES = {
  easy: { angleError: 7, powerError: 0.13, pickTop: 6, think: [1.4, 2.4], greed: 0.7, walk: 2 },
  normal: { angleError: 3.2, powerError: 0.06, pickTop: 3, think: [0.9, 1.6], greed: 1, walk: 2.6 },
  hard: { angleError: 0.9, powerError: 0.025, pickTop: 1, think: [0.6, 1.1], greed: 1.25, walk: 3.2 },
};

const ANGLES = [-30, -15, 0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80];
const POWERS = [0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92, 1];

function gaussian(rng) {
  return (rng.next() + rng.next() + rng.next() - 1.5) / 0.5;
}

export function evaluateBlast(match, x, y, blast, shooter) {
  let score = 0;
  for (const c of match.worms) {
    if (!c.alive) continue;
    const distance = Math.hypot(c.x - x, c.y - y);
    const reach = blast.radius + c.r;
    if (distance >= reach) continue;
    const strength = 1 - distance / reach;
    const damage = Math.min(c.hp, blast.damage * strength);
    const kill = damage >= c.hp;
    if (c.team === shooter.team) score -= damage * (c === shooter ? 2.4 : 1.7) + (kill ? 70 : 0);
    else score += damage + (kill ? 38 : 0) + (c.boss ? 0 : 0);
  }
  for (const o of match.objects) {
    if (o.dead || o.type !== 'barrel' || !o.target) continue;
    if (Math.hypot(o.x - x, o.y - y) < blast.radius + o.r) score += 22;
  }
  return score;
}

export function planShot(match, worm, level, rng) {
  const options = [];
  const team = worm.team;
  const enemies = match.worms.filter(w => w.alive && w.team !== team);
  if (!enemies.length) return null;
  if (ammoFor(match, team, 'shotgun') > 0) {
    const def = WEAPONS.shotgun;
    for (const enemy of enemies) {
      const dx = enemy.x - worm.x;
      if (Math.hypot(dx, enemy.y - worm.y) > def.range) continue;
      const facing = dx >= 0 ? 1 : -1;
      const angle = (Math.atan2(-(enemy.y - worm.y), Math.abs(dx)) * 180) / Math.PI;
      if (angle < -80 || angle > 80) continue;
      const shot = traceShot(match, { ...worm, facing }, angle, def.range);
      if (shot.worm === enemy) options.push({ weapon: 'shotgun', facing, angle, power: 1, score: Math.min(enemy.hp, def.damage) * level.greed + 4 });
    }
  }
  for (const weapon of ['rocket', 'grenade']) {
    if (ammoFor(match, team, weapon) <= 0) continue;
    const def = WEAPONS[weapon];
    const fuses = def.fuse ? [2, 3, 4] : [undefined];
    for (const facing of [-1, 1]) {
      for (const angle of ANGLES) {
        for (const power of POWERS) {
          for (const fuse of fuses) {
            const result = simulateShot(match, worm, weapon, { angle, power, fuse, facing });
            if (result.outcome !== 'explode') continue;
            const score = evaluateBlast(match, result.x, result.y, def.blast, worm) * level.greed;
            if (score !== 0) options.push({ weapon, facing, angle, power, fuse, score, x: result.x, y: result.y });
          }
        }
      }
    }
  }
  options.sort((a, b) => b.score - a.score);
  if (!options.length || options[0].score <= 0) return { options: [], best: null };
  const pool = options.slice(0, level.pickTop);
  const best = pool[Math.min(pool.length - 1, Math.floor(rng.next() * pool.length))];
  return { options, best };
}

export function createAI({ difficulty = 'normal', seed = 11 } = {}) {
  const level = DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal;
  const rng = createRng(seed);
  let state = { turn: -1 };

  function reset(match) {
    state = {
      turn: match.turn.number, stage: 'think', clock: 0, wait: rng.range(...level.think), plan: null,
      walked: 0, replans: 0, lastX: 0, stuck: 0, jumpWait: 0, fireWait: 0,
    };
  }

  function think(match, worm) {
    const planned = planShot(match, worm, level, rng);
    if (!planned || !planned.best) return { walk: true };
    const best = planned.best;
    return {
      weapon: best.weapon, facing: best.facing, fuse: best.fuse,
      angle: best.angle + gaussian(rng) * level.angleError,
      power: Math.max(0.12, Math.min(1, best.power + gaussian(rng) * level.powerError)),
    };
  }

  function walk(match, worm, input, dt) {
    const enemies = match.worms.filter(w => w.alive && w.team !== worm.team);
    if (!enemies.length) {
      input.skip = true;
      return;
    }
    const target = enemies.reduce((best, w) => (Math.abs(w.x - worm.x) < Math.abs(best.x - worm.x) ? w : best), enemies[0]);
    if (target.x >= worm.x) input.right = true;
    else input.left = true;
    state.walked += dt;
    state.jumpWait -= dt;
    state.stuck = Math.abs(worm.x - state.lastX) < 0.12 ? state.stuck + dt : 0;
    state.lastX = worm.x;
    if (worm.grounded && state.stuck > 0.2 && state.jumpWait <= 0) {
      input.jump = true;
      state.jumpWait = 0.8;
    }
    if (state.walked >= level.walk || state.stuck > 1.2) {
      state.replans++;
      state.stage = 'think';
      state.wait = 0.3;
    }
  }

  return {
    difficulty,
    input(match, dt) {
      const input = neutralInput();
      const t = match.turn;
      if (match.result || t.phase === 'result') return input;
      if (state.turn !== t.number) reset(match);
      if (t.phase !== 'aiming') return input;
      const worm = activeWorm(match);
      if (!worm || !worm.alive) return input;
      state.clock += dt;
      if (state.clock > match.turnTime - 1.5) {
        input.skip = true;
        return input;
      }
      if (state.stage === 'think') {
        state.wait -= dt;
        if (state.wait > 0) return input;
        state.plan = think(match, worm);
        if (state.plan.walk) {
          if (state.replans >= 2) {
            input.skip = true;
            return input;
          }
          state.stage = 'walk';
          state.walked = 0;
          state.lastX = worm.x;
          state.stuck = 0;
        } else state.stage = 'prep';
      }
      if (state.stage === 'walk') {
        walk(match, worm, input, dt);
        return input;
      }
      const plan = state.plan;
      if (state.stage === 'prep') {
        if (t.weapon !== plan.weapon) {
          input.select = plan.weapon;
          return input;
        }
        if (plan.fuse !== undefined && WEAPONS[plan.weapon].fuse && t.fuse !== plan.fuse) {
          input.fuse = plan.fuse > t.fuse ? 1 : -1;
          return input;
        }
        if (worm.facing !== plan.facing) {
          if (plan.facing > 0) input.right = true;
          else input.left = true;
          return input;
        }
        const diff = plan.angle - worm.aim;
        if (Math.abs(diff) > 1) {
          if (diff > 0) input.up = true;
          else input.down = true;
          return input;
        }
        state.stage = 'fire';
        state.fireWait = 0.25;
      }
      if (state.stage === 'fire') {
        state.fireWait -= dt;
        if (state.fireWait > 0) return input;
        if (WEAPONS[plan.weapon].mode === 'charge') input.charge = !t.charging || t.charge < plan.power;
        else {
          input.charge = true;
          state.stage = 'think';
          state.wait = 0.45;
          state.replans = 0;
        }
      }
      return input;
    },
  };
}
