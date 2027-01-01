// The computer opponent. It plans with the simulation's own projectile stepper, then plays the plan
// through the same input object a person uses: it walks, switches tool, aims, charges and fires.
import { createRng } from '#sim/rng';
import { WEAPONS } from '#sim/weapons';
import { activeWorm, ammoFor, neutralInput } from '#sim/match';
import { meleeTargets, traceShot } from '#sim/combat';
import { makeAirstrike, makeSeeker, simulateShot, stepProjectile } from '#sim/ordnance';
import { surfaceBelow } from '#sim/terrain';

// `tools` are the specialist tools a level of the computer may use on top of rocket, grenade and scatter gun.
export const DIFFICULTIES = {
  easy: { angleError: 7, powerError: 0.13, pickTop: 6, think: [1.4, 2.4], greed: 0.7, walk: 2, tools: ['haymaker'] },
  normal: { angleError: 3.2, powerError: 0.06, pickTop: 3, think: [0.9, 1.6], greed: 1, walk: 2.6, tools: ['haymaker', 'cluster', 'bison', 'dynamite'] },
  hard: {
    angleError: 0.9, powerError: 0.025, pickTop: 1, think: [0.6, 1.1], greed: 1.25, walk: 3.2,
    tools: ['haymaker', 'cluster', 'bison', 'dynamite', 'airstrike', 'seeker'],
  },
};

const ANGLES = [-30, -15, 0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80];
const POWERS = [0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92, 1];
// A seed bomb's bomblets scatter, so it is scored as one middling blast.
const CLUSTER_BURST = { radius: 52, damage: 38 };

function gaussian(rng) {
  return (rng.next() + rng.next() + rng.next() - 1.5) / 0.5;
}

// `spare` leaves the shooter out, for tools the shooter runs away from.
export function evaluateBlast(match, x, y, blast, shooter, spare = false) {
  let score = 0;
  for (const c of match.worms) {
    if (!c.alive || (spare && c === shooter)) continue;
    const distance = Math.hypot(c.x - x, c.y - y);
    const reach = blast.radius + c.r;
    if (distance >= reach) continue;
    const strength = 1 - distance / reach;
    const damage = Math.min(c.hp, blast.damage * strength);
    const kill = damage >= c.hp;
    if (c.team === shooter.team) score -= damage * (c === shooter ? 2.4 : 1.7) + (kill ? 70 : 0);
    else score += damage + (kill ? 38 : 0);
  }
  for (const o of match.objects) {
    if (o.dead || o.type !== 'barrel' || !o.target) continue;
    if (Math.hypot(o.x - x, o.y - y) < blast.radius + o.r) score += 22;
  }
  return score;
}

// True when the ground runs on for `reach` units in direction `dir` without a drop into the sea or a wall.
export function canRun(match, worm, dir, reach = 150, step = 14) {
  let feet = worm.y + worm.r;
  for (let k = 8; k <= reach; k += 8) {
    const top = surfaceBelow(match.terrain, worm.x + dir * k, Math.max(0, feet - 16), match.waterY);
    if (top < 0 || top > match.waterY - 24 || Math.abs(top - feet) > step) return false;
    feet = top;
  }
  return true;
}

// Projectiles are stepped into a scratch event list so that planning leaves the match untouched.
function quietly(match, work) {
  const saved = match.events;
  match.events = [];
  try {
    return work();
  } finally {
    match.events = saved;
  }
}

function land(match, p) {
  let outcome = null;
  for (let i = 0; i < 900 && !outcome; i++) outcome = stepProjectile(match, p, 1 / 60);
  return outcome === 'explode' ? { x: p.x, y: p.y } : null;
}

function shootersAt(worm, facing) {
  return facing === worm.facing ? worm : { ...worm, facing };
}

function nearEdge(match, enemy, dir) {
  for (const k of [36, 64, 92]) {
    const top = surfaceBelow(match.terrain, enemy.x + dir * k, Math.max(0, enemy.y - 30), match.waterY);
    if (top < 0 || top > match.waterY - 20) return true;
  }
  return false;
}

function* planSpecial(match, worm, level, enemies, options) {
  const team = worm.team;
  const allowed = weapon => level.tools.includes(weapon) && ammoFor(match, team, weapon) > 0;
  const byDistance = [...enemies].sort((a, b) => Math.abs(a.x - worm.x) - Math.abs(b.x - worm.x));
  if (allowed('haymaker')) {
    const def = WEAPONS.haymaker;
    for (const facing of [-1, 1]) {
      const victims = meleeTargets(match, shootersAt(worm, facing), def.reach);
      if (!victims.length || victims.some(v => v.team === team)) continue;
      const edge = victims.some(v => nearEdge(match, v, facing));
      options.push({ weapon: 'haymaker', facing, angle: 0, power: 1, score: (def.damage * victims.length + (edge ? 40 : 0) + 6) * level.greed });
    }
  }
  yield;
  if (allowed('dynamite')) {
    for (const enemy of byDistance) {
      if (Math.hypot(enemy.x - worm.x, enemy.y - worm.y) > 66) break;
      const away = enemy.x >= worm.x ? -1 : 1;
      const flee = [away, -away].find(dir => canRun(match, worm, dir, 190));
      if (!flee) continue;
      const score = evaluateBlast(match, worm.x, worm.y, WEAPONS.dynamite.blast, worm, true) * level.greed;
      options.push({ weapon: 'dynamite', facing: flee === 1 ? -1 : 1, angle: 0, power: 1, score, flee });
    }
  }
  yield;
  if (allowed('bison')) {
    for (const enemy of byDistance) {
      const dx = enemy.x - worm.x;
      const facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) < 50 || Math.abs(dx) > 440 || Math.abs(enemy.y - worm.y) > 46) continue;
      if (!canRun(match, worm, facing, Math.abs(dx) - 12, 20)) continue;
      const friend = match.worms.some(w => w.alive && w !== worm && w.team === team && (w.x - worm.x) * facing > 0 && Math.abs(w.x - worm.x) < Math.abs(dx));
      if (friend) continue;
      options.push({ weapon: 'bison', facing, angle: 0, power: 1, score: evaluateBlast(match, enemy.x, enemy.y, WEAPONS.bison.blast, worm) * level.greed * 0.9 });
    }
  }
  yield;
  if (allowed('airstrike')) {
    for (const enemy of byDistance.slice(0, 3)) {
      yield;
      for (const shift of [-36, 0, 36]) {
        const target = { x: enemy.x + shift, y: enemy.y };
        if (target.x < 40 || target.x > match.terrain.w - 40) continue;
        const score = quietly(match, () => makeAirstrike(match, worm, target).reduce((sum, bomb) => {
          bomb.silent = true;
          const hit = land(match, bomb);
          return hit ? sum + evaluateBlast(match, hit.x, hit.y, WEAPONS.airstrike.blast, worm) : sum;
        }, 0));
        options.push({ weapon: 'airstrike', facing: enemy.x >= worm.x ? 1 : -1, angle: 0, power: 1, target, score: score * level.greed * 0.92 });
      }
    }
  }
  yield;
  if (allowed('seeker')) {
    for (const enemy of byDistance.slice(0, 3)) {
      yield;
      const facing = enemy.x >= worm.x ? 1 : -1;
      for (const angle of [25, 50, 75]) {
        const hit = quietly(match, () => {
          const missile = makeSeeker(match, shootersAt(worm, facing), angle, { x: enemy.x, y: enemy.y });
          missile.silent = true;
          return land(match, missile);
        });
        if (hit) options.push({ weapon: 'seeker', facing, angle, power: 1, target: { x: enemy.x, y: enemy.y }, score: evaluateBlast(match, hit.x, hit.y, WEAPONS.seeker.blast, worm) * level.greed * 0.9 });
      }
    }
  }
}

// Planning is a generator so the computer can think a little every tick instead of stalling a frame.
// It yields at fixed points, so how many ticks a plan takes never depends on the machine.
// Adds the computer's human-like error to a plan, keeping it something the controls can actually reach.
export function roughen(best, level, rng) {
  return {
    weapon: best.weapon, facing: best.facing, fuse: best.fuse, target: best.target, flee: best.flee,
    angle: Math.max(-90, Math.min(90, best.angle + gaussian(rng) * level.angleError)),
    power: Math.max(0.12, Math.min(1, best.power + gaussian(rng) * level.powerError)),
  };
}

export function* planSteps(match, worm, level, rng) {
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
  const lobbed = ['rocket', 'grenade', ...(level.tools.includes('cluster') ? ['cluster'] : [])];
  let slices = 0;
  for (const weapon of lobbed) {
    if (ammoFor(match, team, weapon) <= 0) continue;
    const def = WEAPONS[weapon];
    const blast = weapon === 'cluster' ? CLUSTER_BURST : def.blast;
    const fuses = weapon === 'cluster' ? [2, 4] : def.fuse ? [2, 3, 4] : [undefined];
    for (const facing of [-1, 1]) {
      for (const angle of ANGLES) {
        for (const power of POWERS) {
          for (const fuse of fuses) {
            const result = simulateShot(match, worm, weapon, { angle, power, fuse, facing });
            if (result.outcome !== (weapon === 'cluster' ? 'split' : 'explode')) continue;
            const score = evaluateBlast(match, result.x, result.y, blast, worm) * level.greed;
            if (score !== 0) options.push({ weapon, facing, angle, power, fuse, score, x: result.x, y: result.y });
          }
        }
        if (++slices % 3 === 0) yield;
      }
    }
  }
  yield* planSpecial(match, worm, level, enemies, options);
  options.sort((a, b) => b.score - a.score);
  if (!options.length || options[0].score <= 0) return { options: [], best: null };
  const pool = options.slice(0, level.pickTop);
  const best = pool[Math.min(pool.length - 1, Math.floor(rng.next() * pool.length))];
  return { options, best };
}

export function planShot(match, worm, level, rng) {
  const steps = planSteps(match, worm, level, rng);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

export function createAI({ difficulty = 'normal', seed = 11 } = {}) {
  const level = DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal;
  const rng = createRng(seed);
  let state = { turn: -1 };

  function reset(match) {
    state = {
      turn: match.turn.number, stage: 'think', clock: 0, wait: rng.range(...level.think), plan: null,
      walked: 0, replans: 0, lastX: 0, stuck: 0, jumpWait: 0, fireWait: 0, flee: 0, planner: null, planned: undefined,
    };
  }

  function decide(planned) {
    if (!planned || !planned.best) return { walk: true };
    return roughen(planned.best, level, rng);
  }

  // Walks in `dir`, hopping when blocked.
  function go(worm, input, dir, dt) {
    input[dir > 0 ? 'right' : 'left'] = true;
    state.jumpWait -= dt;
    state.stuck = Math.abs(worm.x - state.lastX) < 0.12 ? state.stuck + dt : 0;
    state.lastX = worm.x;
    if (worm.grounded && state.stuck > 0.2 && state.jumpWait <= 0) {
      input.jump = true;
      state.jumpWait = 0.8;
    }
  }

  function walk(match, worm, input, dt) {
    const enemies = match.worms.filter(w => w.alive && w.team !== worm.team);
    if (!enemies.length) {
      input.skip = true;
      return;
    }
    const near = (a, b) => (Math.abs(a.x - worm.x) < Math.abs(b.x - worm.x) ? a : b);
    let target = enemies.reduce(near, enemies[0]);
    const crates = match.objects.filter(o => o.type === 'crate' && !o.dead && !o.parachute && Math.abs(o.x - worm.x) < 420);
    if (crates.length && (state.turn + Math.round(worm.x)) % 3 !== 0) target = crates.reduce(near, crates[0]);
    state.walked += dt;
    const dir = target.x >= worm.x ? 1 : -1;
    // Never step off the island: where the ground ends, stop walking and think again.
    const edge = !canRun(match, worm, dir, 56, 18);
    if (!edge) go(worm, input, dir, dt);
    if (edge || state.walked >= level.walk || state.stuck > 1.2) {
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
      const worm = activeWorm(match);
      if (t.phase === 'action') {
        if (state.flee && worm?.alive && t.retreat > 0) go(worm, input, state.flee, dt);
        return input;
      }
      if (t.phase !== 'aiming') return input;
      if (!worm || !worm.alive) return input;
      state.clock += dt;
      if (state.clock > match.turnTime - 1.5) {
        input.skip = true;
        return input;
      }
      if (state.stage === 'think') {
        state.wait -= dt;
        state.planner ??= planSteps(match, worm, level, rng);
        for (let i = 0; i < 2 && state.planned === undefined; i++) {
          const step = state.planner.next();
          if (step.done) state.planned = step.value;
        }
        if (state.wait > 0 || state.planned === undefined) return input;
        state.plan = decide(state.planned);
        state.planner = null;
        state.planned = undefined;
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
          input.face = plan.facing;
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
        const def = WEAPONS[plan.weapon];
        if (def.mode === 'charge') input.charge = !t.charging || t.charge < plan.power;
        else {
          if (def.mode === 'target') {
            input.target = plan.target;
            input.charge = !def.clickFires;
          } else input.charge = true;
          state.flee = plan.flee ?? 0;
          state.stage = 'think';
          state.wait = 0.45;
          state.replans = 0;
        }
      }
      return input;
    },
  };
}
