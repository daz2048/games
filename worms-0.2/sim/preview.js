// Previews where a shot would go, for the aim-assist dots. Runs the real projectile stepper on a scratch
// projectile, so wind, bounces and the fuse behave exactly as they will in the game.
import { makeShot, stepProjectile } from '#sim/ordnance';
import { WEAPONS } from '#sim/weapons';

const PREVIEWED = new Set(['rocket', 'grenade', 'cluster']);

export function canPreview(weaponId) {
  return PREVIEWED.has(weaponId);
}

// Returns points {x, y, t} roughly every `every` seconds, up to `seconds` of flight or the first impact.
export function previewShot(match, worm, weaponId, { power, fuse, seconds = 6, every = 0.07 }) {
  if (!canPreview(weaponId) || !WEAPONS[weaponId]) return [];
  const p = makeShot(match, worm, weaponId, { angle: worm.aim, power, fuse });
  p.silent = true;
  p.owner = worm.id;
  const points = [];
  const dt = 1 / 60;
  let next = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const outcome = stepProjectile(match, p, dt);
    if (p.age >= next) {
      points.push({ x: p.x, y: p.y, t: p.age });
      next += every;
    }
    if (outcome) {
      points.push({ x: p.x, y: p.y, t: p.age, end: true });
      break;
    }
  }
  return points;
}
