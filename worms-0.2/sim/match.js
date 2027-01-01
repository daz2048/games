// The match: terrain, teams, turn engine and rules. Everything is advanced by `step`, which is the only
// thing that changes state, so a match can be replayed from its config and inputs.
//
// Input (one object per tick, shared by people and the computer):
//   left, right, up, down   held       move / aim
//   jump, hop               edge       jump forward / high backward hop
//   charge                  held       hold to charge, release to fire; instant tools fire on press
//   select                  weapon id  switch tool (aiming phase only)
//   fuse                    -1 | +1    change grenade/keg fuse
//   target                  {x, y}     map click for targeted tools
//   aim                     degrees    absolute aim (mouse), overrides up/down
//   face                    -1 | 1     turn to face a side without walking (mouse aiming)
//   skip                    edge       end the turn without attacking
import { ARSENALS, WEAPONS, WEAPON_IDS, isCharged } from '#sim/weapons';
import { CHARGE_MIN_SPEED, DT, TURN, WORM } from '#sim/constants';
import { explode, hurt, kill, meleeTargets, pushEvent, traceShot } from '#sim/combat';
import { findStandable, generateTerrain } from '#sim/mapgen';
import { launch, moveBody, stepWorm, unstick } from '#sim/physics';
import { createRng } from '#sim/rng';
import { carveCircle, fillSegment, overlaps, surfaceBelow } from '#sim/terrain';
import { checkObjective } from '#sim/objectives';
import { finishProjectile, makeAirstrike, makeBison, makeDrop, makeSeeker, makeShot, stepProjectile } from '#sim/ordnance';

export const AIM_RATE = 75;
const NAMES = ['Pip', 'Pebble', 'Moss', 'Cove', 'Bruno', 'Maks', 'Hela', 'Burek', 'Zbyszek', 'Basia', 'Kuba', 'Tosia',
  'Gucio', 'Mruk', 'Lipa', 'Brzoza', 'Sosna', 'Jodła', 'Olcha', 'Grab', 'Klon', 'Jarzębina', 'Wiąz', 'Dąb'];
export const TEAM_NAMES = ['Coral', 'Teal', 'Gold', 'Violet', 'Azure', 'Lime'];
const BARREL = { radius: 60, damage: 48, push: 320 };

export const neutralInput = () => ({
  left: false, right: false, up: false, down: false, jump: false, hop: false, charge: false,
  select: null, fuse: 0, target: null, aim: null, face: 0, skip: false,
});

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function activeWorm(match) {
  return match.turn.worm >= 0 ? match.worms[match.turn.worm] : null;
}

export function activeTeam(match) {
  return match.turn.team >= 0 ? match.teams[match.turn.team] : null;
}

export function ammoFor(match, teamIndex, weaponId) {
  return match.teams[teamIndex].ammo[weaponId] ?? 0;
}

function rollWind(match) {
  const { windMax, windFixed } = match.world;
  if (windFixed !== null && windFixed !== undefined) return windFixed;
  return Math.round((match.rng.next() * 2 - 1) * windMax * 2) / 2;
}

function newWorm(match, team, name, spot, options) {
  const scale = options.scale ?? 1;
  const hp = options.hp ?? team.hp;
  // Spawn spots fit a standard wormling; a bigger one is lifted so its feet are on the same ground.
  const y = spot.y - WORM.radius * (scale - 1);
  return {
    id: match.worms.length, team: team.index, name, x: spot.x, y, px: spot.x, py: y, vx: 0, vy: 0,
    r: WORM.radius * scale, scale, hp, maxHp: hp, resist: options.resist ?? 1, boss: Boolean(options.boss),
    hat: options.hat ?? team.hat, facing: team.index % 2 === 0 ? 1 : -1, aim: 25, grounded: true, state: 'idle',
    walkPhase: 0, hurt: 0, alive: true, cause: null, lastHit: null,
  };
}

// The free spot closest to `targetX`, keeping as much distance from the wormlings already placed as the pool allows.
function nearestFree(pool, used, targetX) {
  for (const separation of [64, 40, 22, 8]) {
    let best = null;
    for (const s of pool) {
      if (used.some(u => Math.hypot(u.x - s.x, u.y - s.y) < separation)) continue;
      if (!best || Math.abs(s.x - targetX) < Math.abs(best.x - targetX)) best = s;
    }
    if (best) return best;
  }
  return null;
}

function placeTeams(match, teamConfigs) {
  const terrain = match.terrain;
  const spots = findStandable(terrain, { waterY: match.waterY });
  const used = [];
  const count = teamConfigs.length;
  const margin = 70;
  teamConfigs.forEach((config, index) => {
    const team = match.teams[index];
    const size = config.size ?? 3;
    const names = config.names ?? [];
    const lo = margin + ((terrain.w - margin * 2) * index) / count;
    const hi = margin + ((terrain.w - margin * 2) * (index + 1)) / count;
    const dry = spots.filter(s => s.y < match.waterY - 30);
    const zone = dry.filter(s => s.x >= lo && s.x <= hi);
    for (let k = 0; k < size; k++) {
      let targetX = lo + ((hi - lo) * (k + 0.5)) / size + match.rng.range(-0.18, 0.18) * ((hi - lo) / size);
      if (config.spawns?.[k] !== undefined) targetX = config.spawns[k];
      // The team's own stretch of the map first; a stretch that is all one narrow ledge falls back to the whole map.
      const best = [zone, dry].reduce((found, pool) => found ?? nearestFree(pool, used, targetX), null);
      if (!best) throw new Error('The battlefield has no room for every wormling');
      used.push(best);
      const options = config.worms?.[k] ?? {};
      const worm = newWorm(match, team, options.name ?? names[k] ?? NAMES[(index * 6 + k) % NAMES.length], best, options);
      unstick(terrain, worm);
      worm.px = worm.x;
      worm.py = worm.y;
      match.worms.push(worm);
      team.worms.push(worm.id);
    }
    team.next = match.rng.int(team.worms.length);
  });
}

export function createMatch(config = {}) {
  const rng = createRng(config.seed ?? 1);
  const mapConfig = config.map ?? {};
  let terrain = mapConfig.terrain;
  let waterY = mapConfig.waterY;
  if (!terrain) {
    const generated = generateTerrain({ recipe: 'island', seed: 1, ...mapConfig });
    terrain = generated.terrain;
    waterY = generated.waterY;
  }
  const world = {
    gravity: 1, friction: 1, windMax: 3, windFixed: null, water: 'water', rise: TURN.suddenDeathRise,
    suddenDeath: 20, ...config.world,
  };
  const match = {
    config, rng, terrain, waterY, baseWaterY: waterY, world, wind: 0, time: 0, nextId: 1,
    teams: [], worms: [], projectiles: [], objects: [], graves: [], pending: [], events: [],
    turnTime: config.turnTime ?? TURN.time, round: 0, result: null,
    turn: { number: 0, team: -1, worm: -1, phase: 'ready', phaseTime: 0, timer: 0, weapon: 'rocket', fuse: 3, charge: 0, charging: false, prevCharge: false, target: null, used: {}, retreat: 0, settle: 0, still: 0, cooldown: 0 },
  };
  const teamConfigs = config.teams ?? [{}, {}];
  teamConfigs.forEach((tc, index) => {
    match.teams.push({
      index, name: tc.name ?? TEAM_NAMES[index % TEAM_NAMES.length], color: tc.color ?? index,
      controller: tc.controller ?? (index === 0 ? 'human' : 'cpu'), difficulty: tc.difficulty ?? 'normal',
      hp: tc.hp ?? WORM.hp, hat: tc.hat ?? 'bandana', worms: [], next: 0, ammo: { ...(tc.arsenal ?? ARSENALS.classic) },
      lastWeapon: 'rocket', stats: { dealt: 0, taken: 0, kills: 0, splashed: 0, drowned: 0, shots: 0, crates: 0, turns: 0 },
    });
  });
  placeTeams(match, teamConfigs);
  for (const o of config.objects ?? []) addObject(match, spaced(match, o));
  beginTurn(match, 0);
  match.events.length = 0;
  return match;
}

// Scans outwards for the nearest column with dry ground, so level data survives a recipe change.
function nearestLand(match, x) {
  const dry = column => {
    const top = surfaceBelow(match.terrain, column, 0, match.waterY);
    return top > 0 && top < match.waterY - 24;
  };
  for (let d = 0; d < 400; d += 4) {
    if (dry(x + d)) return x + d;
    if (dry(x - d)) return x - d;
  }
  return x;
}

// Keeps level objects off the wormlings' starting spots, so a barrel never starts under someone's feet.
function spaced(match, spec) {
  if (spec.y !== undefined || spec.parachute) return spec;
  const room = spec.type === 'mine' ? 90 : 44;
  const taken = x => match.worms.some(w => Math.abs(w.x - x) < room);
  for (let d = 0; d < 400; d += 24) {
    for (const x of d === 0 ? [spec.x] : [spec.x + d, spec.x - d]) {
      if (x > 20 && x < match.terrain.w - 20 && !taken(x)) return { ...spec, x };
    }
  }
  return spec;
}

export function addObject(match, spec) {
  const x = spec.y === undefined && !spec.parachute ? nearestLand(match, spec.x) : spec.x;
  let y = spec.y;
  if (y === undefined) {
    const top = surfaceBelow(match.terrain, x, 0, match.waterY);
    y = (top < 0 ? match.waterY - 20 : top) - 12;
  }
  if (spec.type === 'mine') {
    const p = makeDrop(match, { id: -1, team: null, x, y, facing: 1, r: 9 }, 'mine');
    Object.assign(p, { x, y: y + 6, px: x, py: y + 6, vx: 0, vy: 0, arm: 0 });
    match.projectiles.push(p);
    return p;
  }
  const o = {
    id: match.nextId++, type: spec.type, x, y, px: x, py: y, vx: 0, vy: 0, r: spec.type === 'barrel' ? 9 : 10,
    hp: spec.hp ?? 24, grounded: false, dead: false, fuse: null, target: Boolean(spec.target), skin: spec.skin ?? null,
    parachute: Boolean(spec.parachute), kind: spec.kind ?? null, weapon: spec.weapon ?? null, amount: spec.amount ?? 0,
  };
  match.objects.push(o);
  return o;
}

function nextTeamIndex(match, from) {
  const n = match.teams.length;
  for (let i = 1; i <= n; i++) {
    const index = (from + i) % n;
    if (match.teams[index].worms.some(id => match.worms[id].alive)) return index;
  }
  return -1;
}

function beginTurn(match, teamIndex) {
  const team = match.teams[teamIndex];
  const ids = team.worms;
  let worm = null;
  for (let i = 0; i < ids.length; i++) {
    const candidate = match.worms[ids[(team.next + i) % ids.length]];
    if (candidate.alive) {
      worm = candidate;
      team.next = (team.next + i + 1) % ids.length;
      break;
    }
  }
  const t = match.turn;
  t.number++;
  team.stats.turns++;
  t.team = teamIndex;
  t.worm = worm.id;
  t.phase = 'ready';
  t.phaseTime = 0;
  t.timer = match.turnTime;
  t.weapon = team.ammo[team.lastWeapon] > 0 ? team.lastWeapon : 'rocket';
  t.fuse = WEAPONS[t.weapon].fuse?.[2] ?? 3;
  t.charge = 0;
  t.charging = false;
  t.prevCharge = false;
  t.target = null;
  t.used = {};
  t.retreat = 0;
  t.settle = 0;
  t.still = 0;
  t.cooldown = 0;
  match.wind = rollWind(match);
  pushEvent(match, { type: 'turn', team: teamIndex, worm: worm.id, number: t.number, wind: match.wind });
}

export function canSelect(match, weaponId) {
  const t = match.turn;
  return t.phase === 'aiming' && !t.charging && Object.hasOwn(WEAPONS, weaponId) && ammoFor(match, t.team, weaponId) > 0;
}

function selectWeapon(match, weaponId) {
  if (!canSelect(match, weaponId) || weaponId === match.turn.weapon) return;
  const t = match.turn;
  const def = WEAPONS[weaponId];
  t.weapon = weaponId;
  t.target = null;
  t.fuse = def.fuse?.[2] ?? t.fuse;
  match.teams[t.team].lastWeapon = weaponId;
  pushEvent(match, { type: 'weapon', weapon: weaponId });
}

function endTurn(match) {
  const t = match.turn;
  if (t.phase === 'settling' || t.phase === 'resolution' || match.result) return;
  t.phase = 'settling';
  t.settle = 0;
  t.still = 0;
  t.charging = false;
  t.charge = 0;
}

function commitAttack(match) {
  const t = match.turn;
  t.phase = 'action';
  t.retreat = TURN.retreat;
  t.charging = false;
  t.charge = 0;
}

function spend(match, weaponId) {
  const team = match.teams[match.turn.team];
  if (Number.isFinite(team.ammo[weaponId])) team.ammo[weaponId]--;
  if (WEAPONS[weaponId].attack) team.stats.shots++;
  match.turn.used[weaponId] = (match.turn.used[weaponId] ?? 0) + 1;
}

function validTarget(match, def, worm, target) {
  if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return false;
  if (target.x < 0 || target.x >= match.terrain.w || target.y < -400 || target.y > match.waterY) return false;
  if (def.id === 'plank') return Math.hypot(target.x - worm.x, target.y - worm.y) <= def.reach;
  if (def.id === 'warp') return !overlaps(match.terrain, target.x, target.y, worm.r) && target.y < match.waterY - worm.r - 8;
  return true;
}

// Lifts everything that ended up inside new terrain (a plank laid over it) back onto the surface.
function liftBodies(match) {
  const bodies = [...match.worms.filter(w => w.alive), ...match.objects.filter(o => !o.dead && !o.parachute), ...match.graves, ...match.projectiles.filter(p => p.type === 'mine')];
  for (const b of bodies) {
    if (!overlaps(match.terrain, b.x, b.y, b.r)) continue;
    unstick(match.terrain, b);
    b.px = b.x;
    b.py = b.y;
    if (b.grounded !== undefined) b.grounded = false;
    if (b.rest !== undefined) b.rest = false;
  }
}

// Starts the selected tool. Returns false when it cannot be used right now.
export function fire(match, power = 1, target = null) {
  const t = match.turn;
  const w = activeWorm(match);
  if (match.result || !w || !w.alive || t.phase !== 'aiming') return false;
  const def = WEAPONS[t.weapon];
  if (ammoFor(match, t.team, def.id) <= 0) return false;
  if (def.mode === 'target') {
    const spot = target ?? t.target;
    if (!validTarget(match, def, w, spot)) return false;
    t.target = { x: spot.x, y: spot.y };
  }
  switch (def.id) {
    case 'rocket':
      match.projectiles.push(makeShot(match, w, 'rocket', { angle: w.aim, power }));
      break;
    case 'grenade':
    case 'cluster':
      match.projectiles.push(makeShot(match, w, def.id, { angle: w.aim, power, fuse: t.fuse }));
      break;
    case 'shotgun': {
      const shot = traceShot(match, w, w.aim, def.range);
      pushEvent(match, { type: 'shotgun', x: shot.x, y: shot.y, startX: shot.startX, startY: shot.startY, worm: w.id });
      if (shot.worm) {
        hurt(match, shot.worm, def.damage, { team: w.team, worm: w.id, cause: 'bullet' });
        if (shot.worm.alive) launch(shot.worm, shot.dx * def.push, shot.dy * def.push - 40);
      } else if (shot.object) shot.object.hp -= def.damage * 1.5;
      break;
    }
    case 'dynamite':
    case 'mine':
      match.projectiles.push(makeDrop(match, w, def.id, t.fuse));
      break;
    case 'seeker':
      match.projectiles.push(makeSeeker(match, w, w.aim, t.target));
      break;
    case 'airstrike':
      match.projectiles.push(...makeAirstrike(match, w, t.target));
      break;
    case 'bison':
      match.projectiles.push(makeBison(match, w));
      break;
    case 'haymaker': {
      for (const victim of meleeTargets(match, w, def.reach)) {
        hurt(match, victim, def.damage, { team: w.team, worm: w.id, cause: 'punch' });
        if (victim.alive) launch(victim, w.facing * def.push * 0.8 / (victim.resist ?? 1), -def.push * 0.75 / (victim.resist ?? 1));
      }
      pushEvent(match, { type: 'punch', x: w.x + w.facing * (w.r + 8), y: w.y, worm: w.id });
      break;
    }
    case 'drill': {
      const dir = { x: w.facing * Math.cos((w.aim * Math.PI) / 180), y: -Math.sin((w.aim * Math.PI) / 180) };
      for (let d = w.r; d <= def.length; d += 5) {
        carveCircle(match.terrain, w.x + dir.x * d, w.y + dir.y * d, def.radius, { rough: 0.1, scorch: 0 });
      }
      pushEvent(match, { type: 'drill', x: w.x, y: w.y, dx: dir.x, dy: dir.y, length: def.length });
      break;
    }
    case 'warp':
      pushEvent(match, { type: 'warp', from: { x: w.x, y: w.y }, to: { x: t.target.x, y: t.target.y } });
      w.x = w.px = t.target.x;
      w.y = w.py = t.target.y;
      w.vx = w.vy = 0;
      w.grounded = false;
      w.state = 'fall';
      break;
    case 'plank': {
      const half = def.length / 2;
      const angle = (w.aim * Math.PI) / 180;
      const dx = Math.cos(angle) * half;
      const dy = -Math.sin(angle) * half;
      fillSegment(match.terrain, t.target.x - dx, t.target.y - dy, t.target.x + dx, t.target.y + dy, def.thickness);
      liftBodies(match);
      pushEvent(match, { type: 'plank', x: t.target.x, y: t.target.y });
      break;
    }
    default:
      return false;
  }
  spend(match, def.id);
  pushEvent(match, { type: 'fire', weapon: def.id, worm: w.id, power });
  const shots = def.shots ?? 1;
  if (!def.attack) t.target = null;
  else if (def.endsTurn) endTurn(match);
  else if ((t.used[def.id] ?? 0) >= shots) commitAttack(match);
  else t.cooldown = 0.35;
  if (def.mode === 'target') t.target = null;
  t.charging = false;
  t.charge = 0;
  return true;
}

function controlTurn(match, input, dt) {
  const t = match.turn;
  const w = activeWorm(match);
  if (t.phase !== 'aiming' || !w || !w.alive) return;
  t.timer = Math.max(0, t.timer - dt);
  if (t.cooldown > 0) t.cooldown -= dt;
  if (input.select) selectWeapon(match, input.select);
  if (input.face && !t.charging) w.facing = input.face > 0 ? 1 : -1;
  const def = WEAPONS[t.weapon];
  if (input.fuse && def.fuse) t.fuse = clamp(t.fuse + Math.sign(input.fuse), def.fuse[0], def.fuse[1]);
  if (input.aim !== null && input.aim !== undefined) w.aim = clamp(input.aim, -90, 90);
  else w.aim = clamp(w.aim + ((input.up ? 1 : 0) - (input.down ? 1 : 0)) * AIM_RATE * dt, -90, 90);
  if (input.target && def.mode === 'target') {
    t.target = { x: input.target.x, y: input.target.y };
    if (def.clickFires && fire(match, 1, t.target)) {
      t.prevCharge = input.charge;
      return;
    }
  }
  if (input.skip) {
    endTurn(match);
    return;
  }
  const pressed = input.charge && !t.prevCharge;
  if (isCharged(def.id)) {
    if (input.charge && !t.charging && t.cooldown <= 0) {
      t.charging = true;
      t.charge = 0;
    }
    if (t.charging) {
      if (input.charge) {
        t.charge = Math.min(1, t.charge + dt / TURN.charge);
        if (t.charge >= 1) fire(match, 1);
      } else fire(match, Math.max(CHARGE_MIN_SPEED, t.charge));
    }
  } else if (pressed && t.cooldown <= 0) fire(match, 1);
  t.prevCharge = input.charge;
  if (t.timer <= 0 && t.phase === 'aiming') endTurn(match);
}

function bodiesAreStill(match) {
  for (const w of match.worms) if (w.alive && (!w.grounded || Math.abs(w.vx) > 6)) return false;
  for (const o of match.objects) {
    if (o.dead || o.parachute) continue;
    if (o.fuse !== null || !o.grounded || Math.hypot(o.vx, o.vy) > 8) return false;
  }
  for (const p of match.projectiles) {
    if (p.type === 'mine' && p.trigger === null && (p.grounded || p.wait > 0 || p.arm >= 0)) {
      if (Math.hypot(p.vx, p.vy) > 8 && !p.grounded) return false;
      continue;
    }
    return false;
  }
  return match.pending.length === 0;
}

function stepObjects(match, dt) {
  for (const o of match.objects) {
    if (o.dead) continue;
    o.px = o.x;
    o.py = o.y;
    if (o.fuse !== null) {
      o.fuse -= dt;
      if (o.fuse <= 0) {
        o.dead = true;
        explode(match, o.x, o.y, BARREL, { team: o.lastTeam ?? null, worm: null, kind: 'barrel' });
        continue;
      }
    }
    if (o.parachute) {
      o.vx += (match.wind * 5 - o.vx) * Math.min(1, dt * 1.2);
      o.vy = 52;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (overlaps(match.terrain, o.x, o.y + 2, o.r) || o.y >= match.waterY - 4) {
        o.parachute = false;
        o.vx = 0;
        o.vy = 0;
      }
    } else if (!o.grounded || Math.abs(o.vx) > 1 || o.vy !== 0) {
      const move = moveBody(match, o, dt, { restitution: 0.2, friction: 6, minBounce: 60 });
      if (move.grounded && Math.hypot(o.vx, o.vy) < 14) {
        o.grounded = true;
        o.vx = o.vy = 0;
      } else if (!overlaps(match.terrain, o.x, o.y + 1.5, o.r)) o.grounded = false;
    } else if (!overlaps(match.terrain, o.x, o.y + 1.5, o.r)) o.grounded = false;
    if (o.type === 'barrel' && o.hp <= 0 && o.fuse === null) o.fuse = 0.1;
    if (o.y > match.waterY + 4 && !o.parachute) {
      o.dead = true;
      pushEvent(match, { type: 'splash', x: o.x, y: match.waterY, size: 0.7 });
    }
    if (o.type === 'crate' && !o.dead) {
      for (const w of match.worms) {
        if (!w.alive || Math.hypot(w.x - o.x, w.y - o.y) > w.r + o.r) continue;
        collectCrate(match, o, w);
        break;
      }
    }
  }
  match.objects = match.objects.filter(o => !o.dead);
}

function collectCrate(match, o, w) {
  o.dead = true;
  const team = match.teams[w.team];
  team.stats.crates++;
  if (o.kind === 'health') {
    w.hp = Math.min(w.maxHp, w.hp + o.amount);
    pushEvent(match, { type: 'crate', kind: 'health', worm: w.id, amount: o.amount, x: o.x, y: o.y });
  } else {
    team.ammo[o.weapon] = (team.ammo[o.weapon] ?? 0) + o.amount;
    pushEvent(match, { type: 'crate', kind: 'weapon', weapon: o.weapon, worm: w.id, amount: o.amount, x: o.x, y: o.y });
  }
}

function dropCrate(match) {
  const rng = match.rng;
  const x = rng.range(120, match.terrain.w - 120);
  const kind = rng.chance(0.4) ? 'health' : 'weapon';
  const choices = WEAPON_IDS.filter(id => !['rocket', 'grenade', 'shotgun', 'haymaker', 'warp'].includes(id));
  addObject(match, {
    type: 'crate', x, y: -90, parachute: true, kind, amount: kind === 'health' ? 30 : 1 + rng.int(2),
    weapon: kind === 'weapon' ? rng.pick(choices) : null, hp: 999,
  });
  pushEvent(match, { type: 'crateDrop', x });
}

function stepGraves(match, dt) {
  for (const g of match.graves) {
    if (g.rest) continue;
    g.px = g.x;
    g.py = g.y;
    g.age += dt;
    const move = moveBody(match, g, dt, { restitution: 0.1, friction: 8 });
    if (move.grounded && Math.hypot(g.vx, g.vy) < 6) g.rest = true;
    if (g.y > match.waterY + 6) g.rest = true;
  }
}

function finishIfDecided(match) {
  match.result = match.result ?? checkObjective(match);
  if (!match.result) return false;
  match.turn.phase = 'result';
  pushEvent(match, { type: 'result', ...match.result });
  return true;
}

function resolveTurn(match) {
  const t = match.turn;
  t.phase = 'resolution';
  if (finishIfDecided(match)) return;
  const nextIndex = nextTeamIndex(match, t.team);
  if (nextIndex <= t.team) match.round++;
  if (match.round >= match.world.suddenDeath && nextIndex <= t.team) {
    match.waterY = Math.max(match.waterY - match.world.rise, match.baseWaterY - 360);
    pushEvent(match, { type: 'waterRise', waterY: match.waterY });
  }
  if (match.config.crates !== null && match.rng.chance(match.config.crates?.chance ?? 0.35) && nextIndex <= t.team) dropCrate(match);
  beginTurn(match, nextIndex);
}

const hooks = match => ({
  sound: (name, w) => pushEvent(match, { type: 'sfx', name, x: w.x, y: w.y }),
  fall: (w, speed) => {
    const damage = (speed - WORM.fallThreshold) * WORM.fallDamage;
    hurt(match, w, damage, { cause: 'fall' });
    pushEvent(match, { type: 'sfx', name: 'thud', x: w.x, y: w.y, hard: true });
  },
});

export function step(match, input = neutralInput(), dt = DT) {
  if (match.result && match.turn.phase === 'result') {
    for (const w of match.worms) stepWorm(match, w, null, dt, hooks(match));
    stepGraves(match, dt);
    return;
  }
  const t = match.turn;
  match.time += dt;
  t.phaseTime += dt;
  const bound = hooks(match);
  for (const w of match.worms) {
    if (w.alive) {
      w.px = w.x;
      w.py = w.y;
    }
  }
  if (t.phase === 'ready' && t.phaseTime >= TURN.ready) {
    t.phase = 'aiming';
    t.phaseTime = 0;
  }
  const active = activeWorm(match);
  controlTurn(match, input, dt);
  if (t.phase === 'action') t.retreat = Math.max(0, t.retreat - dt);
  for (const w of match.worms) {
    const mobile = w === active && w.alive && (t.phase === 'aiming' || (t.phase === 'action' && t.retreat > 0));
    stepWorm(match, w, mobile ? input : null, dt, bound);
  }
  if (t.phase === 'aiming' && active && !active.alive) endTurn(match);
  if ((t.phase === 'aiming' || t.phase === 'ready') && finishIfDecided(match)) return;
  for (const p of match.projectiles) {
    const outcome = stepProjectile(match, p, dt);
    if (outcome) finishProjectile(match, p, outcome);
  }
  match.projectiles = match.projectiles.filter(p => p.alive);
  stepObjects(match, dt);
  stepGraves(match, dt);
  for (const w of match.worms) {
    if (!w.alive) continue;
    if (w.y - w.r * 0.2 > match.waterY) {
      pushEvent(match, { type: 'splash', x: w.x, y: match.waterY, size: 1 + w.scale * 0.3, worm: w.id });
      kill(match, w, 'water');
    } else if (w.x < -80 || w.x > match.terrain.w + 80) kill(match, w, 'edge');
  }
  if (t.phase === 'action' && t.retreat <= 0 && !match.projectiles.some(p => p.type !== 'mine' || p.trigger !== null)) {
    t.phase = 'settling';
    t.settle = 0;
    t.still = 0;
  }
  if (t.phase === 'action' && active && !active.alive && !match.projectiles.length) {
    t.phase = 'settling';
    t.settle = 0;
    t.still = 0;
  }
  if (t.phase === 'settling') {
    t.settle += dt;
    t.still = bodiesAreStill(match) ? t.still + dt : 0;
    if (t.still >= TURN.settleStill || t.settle >= TURN.settleMax) resolveTurn(match);
  }
}

export function summary(match) {
  return {
    turn: match.turn.number, round: match.round, wind: match.wind,
    teams: match.teams.map(team => ({
      name: team.name, alive: team.worms.filter(id => match.worms[id].alive).length,
      health: team.worms.reduce((sum, id) => sum + (match.worms[id].alive ? match.worms[id].hp : 0), 0),
    })),
  };
}

