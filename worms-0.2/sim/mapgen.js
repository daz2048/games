// Procedural battlefields. Every recipe is deterministic for a seed so levels and shared skirmish seeds repeat.
import { createRng } from './rng.js';
import { AIR, DIRT, PLANK, createTerrain, fillCircle, fillEllipse, fillRect, fillSegment, overlaps, removeSpecks, smooth, solidAt, surfaceBelow } from './terrain.js';

export const DEFAULT_SIZE = { width: 2000, height: 900 };
export const WATER_MARGIN = 140;

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function makeNoise(rng) {
  const table = new Float32Array(1024);
  for (let i = 0; i < table.length; i++) table[i] = rng.next() * 2 - 1;
  return x => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[((i % 1024) + 1024) % 1024];
    const b = table[(((i + 1) % 1024) + 1024) % 1024];
    const s = f * f * (3 - 2 * f);
    return a + (b - a) * s;
  };
}

function fbm(noise, x, octaves = 4) {
  let sum = 0;
  let amplitude = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * 2 ** o + o * 31.7) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
  }
  return sum / total;
}

function fillHeightfield(t, top, bottom) {
  for (let x = 0; x < t.w; x++) {
    const y0 = Math.max(0, Math.round(top(x)));
    if (!Number.isFinite(y0) || y0 >= bottom) continue;
    for (let y = y0; y < bottom; y++) t.cells[y * t.w + x] = DIRT;
  }
}

function tunnel(t, rng, x0, y0, x1, y1, radius) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.ceil(length / 4);
  let wobble = 0;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    wobble += (rng.next() - 0.5) * 3;
    wobble *= 0.9;
    fillCircle(t, lerp(x0, x1, k), lerp(y0, y1, k) + wobble, radius * (0.85 + rng.next() * 0.3), AIR);
  }
}

const RECIPES = {
  // A single wide island, ported from the 0.1 "Moonlit Island".
  island(t, rng, { waterY }) {
    const a = makeNoise(rng);
    const phase = rng.range(0, 6);
    const base = waterY - 170;
    const margin = 60;
    fillHeightfield(t, x => {
      const land = Math.pow(smoothstep(margin, margin + 150, x) * smoothstep(margin, margin + 150, t.w - x), 0.55);
      const hills = 56 * Math.sin(x / 240 + phase) + 20 * Math.sin(x / 76 + phase * 1.7) + 34 * fbm(a, x / 170, 3);
      const top = lerp(waterY + 40, base - hills, land);
      return top < waterY + 6 ? top : Infinity;
    }, t.h);
  },

  // Two tall cliff masses with a bowl and a gap between them, ported from "Twin Cliffs".
  cliffs(t, rng, { waterY }) {
    const profile = [[36, 405], [86, 360], [140, 281], [210, 281], [250, 340], [305, 364], [365, 353], [405, 278], [436, 241], [453, 241]];
    const sx = t.w / 960;
    const sy = waterY / 500;
    const half = t.w / 2;
    const left = new Float32Array(Math.ceil(half));
    left.fill(Infinity);
    for (let i = 1; i < profile.length; i++) {
      const [x0, y0] = profile[i - 1];
      const [x1, y1] = profile[i];
      for (let x = Math.round(x0 * sx); x < Math.round(x1 * sx) && x < left.length; x++) {
        left[x] = lerp(y0, y1, (x - x0 * sx) / ((x1 - x0) * sx)) * sy;
      }
    }
    fillHeightfield(t, x => {
      const v = x < half ? left[Math.floor(x)] : left[Math.floor(t.w - 1 - x)];
      return v ?? Infinity;
    }, t.h);
    for (const side of [0, 1]) {
      const cx = side ? t.w - 150 * sx : 150 * sx;
      fillEllipse(t, cx, 483 * sy, 67 * sx, 62 * sy, AIR);
    }
    smooth(t, 1, 2);
  },

  // Three or four islands of different heights separated by water, with stepping stones and floating rocks.
  archipelago(t, rng, { waterY, islands }) {
    const noise = makeNoise(rng);
    const count = islands ?? 3 + rng.int(2);
    const span = t.w / count;
    const specs = [];
    for (let i = 0; i < count; i++) {
      specs.push({
        c: (i + 0.5) * span + rng.range(-0.1, 0.1) * span,
        hw: span * rng.range(0.38, 0.47),
        peak: rng.range(120, 250),
        bumps: rng.range(0.6, 1.4),
      });
    }
    const height = x => {
      let best = 0;
      for (const s of specs) {
        const u = 1 - ((x - s.c) / s.hw) ** 2;
        if (u > 0) best = Math.max(best, s.peak * Math.pow(u, 0.5) * (1 + 0.16 * s.bumps * fbm(noise, x / 90, 3)));
      }
      return best;
    };
    fillHeightfield(t, x => {
      const h = height(x);
      return h > 14 ? waterY - h : Infinity;
    }, t.h);
    for (let i = 0; i < count; i++) {
      const s = specs[i];
      if (rng.chance(0.7)) {
        const y = waterY - s.peak * 0.45;
        fillEllipse(t, s.c + rng.range(-0.3, 0.3) * s.hw, y, rng.range(26, 46), rng.range(14, 22), AIR);
      }
      if (i < count - 1) {
        const mid = (s.c + s.hw + specs[i + 1].c - specs[i + 1].hw) / 2;
        if (rng.chance(0.65)) fillEllipse(t, mid + rng.range(-20, 20), waterY - rng.range(80, 150), rng.range(24, 46), rng.range(14, 24), DIRT);
      }
    }
    smooth(t, 1, 2);
  },

  // Two high plateaus on either side of a deep valley crossed by a wooden bridge.
  valley(t, rng, { waterY }) {
    const noise = makeNoise(rng);
    const plateau = rng.range(250, 310);
    const floor = rng.range(90, 130);
    const edgeL = t.w * rng.range(0.34, 0.38);
    const edgeR = t.w - edgeL;
    fillHeightfield(t, x => {
      const inside = smoothstep(edgeL - 28, edgeL + 28, x) * (1 - smoothstep(edgeR - 28, edgeR + 28, x));
      const side = Math.pow(smoothstep(30, 110, x) * smoothstep(30, 110, t.w - x), 0.5);
      const h = lerp(plateau, floor, inside) + 24 * fbm(noise, x / 130, 3);
      const top = waterY - lerp(0, h, side);
      return top < waterY - 20 ? top : Infinity;
    }, t.h);
    const bridgeY = waterY - plateau + 6;
    fillSegment(t, edgeL - 12, bridgeY, edgeR + 12, bridgeY, 9, PLANK);
    for (const px of [0.42, 0.58]) fillRect(t, t.w * px - 4, bridgeY + 9, t.w * px + 4, waterY - floor + 4, PLANK);
    smooth(t, 1, 1);
  },

  // A massive island riddled with chambers and tunnels.
  caverns(t, rng, { waterY }) {
    const noise = makeNoise(rng);
    const margin = 70;
    const roof = waterY - 340;
    fillHeightfield(t, x => {
      const side = Math.pow(smoothstep(margin, margin + 160, x) * smoothstep(margin, margin + 160, t.w - x), 0.45);
      const top = lerp(waterY + 40, roof + 50 * fbm(noise, x / 150, 3), side);
      return top < waterY + 6 ? top : Infinity;
    }, t.h);
    const rooms = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const x = lerp(260, t.w - 260, (i + rng.range(0.15, 0.85)) / count);
      const y = rng.range(roof + 130, waterY - 70);
      rooms.push({ x, y, rx: rng.range(50, 95), ry: rng.range(28, 48) });
      fillEllipse(t, x, y, rooms[i].rx, rooms[i].ry, AIR);
    }
    for (let i = 1; i < rooms.length; i++) tunnel(t, rng, rooms[i - 1].x, rooms[i - 1].y, rooms[i].x, rooms[i].y, rng.range(15, 21));
    for (const room of rooms.filter((_, i) => i % 2 === 0)) {
      const top = surfaceBelow(t, room.x, 0, waterY);
      if (top >= 0) tunnel(t, rng, room.x, top - 20, room.x + rng.range(-20, 20), room.y, 17);
    }
    removeSpecks(t, 500);
    smooth(t, 1, 1);
  },
};

export const RECIPE_IDS = Object.keys(RECIPES);

export function generateTerrain({ recipe = 'island', seed = 1, width = DEFAULT_SIZE.width, height = DEFAULT_SIZE.height, waterY, options = {} } = {}) {
  if (!Object.hasOwn(RECIPES, recipe)) throw new Error(`Unknown battlefield recipe: ${recipe}`);
  const water = waterY ?? height - WATER_MARGIN;
  const t = createTerrain(width, height);
  const rng = createRng(seed * 7919 + recipe.length);
  RECIPES[recipe](t, rng, { waterY: water, ...options });
  removeSpecks(t, 120);
  t.dirty = null;
  t.version = 0;
  return { terrain: t, waterY: water };
}

// Open ground a wormling can stand on: air above, solid below, gentle slope, clear of the water and the edges.
export function findStandable(terrain, { waterY, radius = 9, step = 3, headroom = 30, minX = 30, maxX = terrain.w - 30 } = {}) {
  const spots = [];
  for (let x = Math.ceil(minX); x <= maxX; x += step) {
    let y = 0;
    while (y < waterY - 14) {
      const top = surfaceBelow(terrain, x, y, waterY - 14);
      if (top < 0) break;
      y = top + 1;
      let clear = true;
      for (let k = 1; k <= headroom; k += 2) {
        if (solidAt(terrain, x, top - k)) { clear = false; break; }
      }
      if (!clear || top < headroom) continue;
      const left = surfaceBelow(terrain, x - 6, Math.max(0, top - 12), top + 12);
      const right = surfaceBelow(terrain, x + 6, Math.max(0, top - 12), top + 12);
      if (left < 0 || right < 0 || Math.abs(left - right) > 12) continue;
      let cy = top - radius * 2;
      if (overlaps(terrain, x, cy, radius)) continue;
      while (cy < top + radius && !overlaps(terrain, x, cy + 1, radius)) cy++;
      if (overlaps(terrain, x, cy, radius) || !overlaps(terrain, x, cy + 1, radius) || cy + radius > waterY - 8) continue;
      spots.push({ x, y: cy });
    }
  }
  return spots;
}

