// Procedural battlefields. Every recipe is deterministic for a seed so levels and shared skirmish seeds repeat.
import { createRng } from '#sim/rng';
import { AIR, DIRT, PLANK, ROCK, createTerrain, fillCircle, fillEllipse, fillRect, fillSegment, overlaps, removeSpecks, smooth, solidAt, surfaceBelow } from '#sim/terrain';

export const DEFAULT_SIZE = { width: 2000, height: 900 };
export const WATER_MARGIN = 140;

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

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

// Noise with sharp creases where the base noise crosses zero: jagged ridges instead of soft hills.
function ridged(noise, x, octaves = 4) {
  let sum = 0;
  let amplitude = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    sum += (1 - Math.abs(noise(x * 2 ** o + o * 17.3))) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
  }
  return sum / total;
}

// Everything solid from `fromY` down becomes indestructible bedrock, so a battlefield can never be dug away completely.
function bedrock(t, fromY) {
  const start = Math.max(0, Math.floor(fromY)) * t.w;
  for (let i = start; i < t.cells.length; i++) if (t.cells[i] !== AIR) t.cells[i] = ROCK;
}

// A thick curved span between two points, `lift` higher in the middle: a natural rock arch or a wooden bridge.
function arc(t, x0, y0, x1, y1, lift, thickness, material = DIRT) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3);
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    fillCircle(t, lerp(x0, x1, k), lerp(y0, y1, k) - lift * 4 * k * (1 - k), thickness / 2, material);
  }
}

// x where a surface first drops to `y` (or lower) when walking from `from` in direction `dir`; -1 when it never does.
function flankAt(t, from, dir, y, waterY) {
  for (let x = Math.round(from); x > 0 && x < t.w - 1; x += dir) {
    const top = surfaceBelow(t, x, 0, waterY);
    if (top >= y) return x;
  }
  return -1;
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

  // Flat-topped sandstone buttes with steep terraced walls, climbing ledges, alcoves, hoodoo pillars and rock arches over dune-floored canyons.
  mesas(t, rng, { waterY, gap, islands }) {
    const noise = makeNoise(rng);
    const count = islands ?? 5 + rng.int(2);
    const canyon = gap ?? rng.range(80, 125);
    const floor = rng.range(46, 64);
    const margin = 70;
    const weights = Array.from({ length: count }, () => rng.range(0.55, 1.45));
    const share = (t.w - margin * 2 - canyon * (count - 1)) / weights.reduce((a, b) => a + b, 0);
    const buttes = [];
    let left = margin;
    for (let i = 0; i < count; i++) {
      let height = rng.range(160, 340);
      for (let k = 0; k < 8 && i > 0 && Math.abs(height - buttes[i - 1].height) < 45; k++) height = rng.range(160, 340);
      buttes.push({
        left, right: left + share * weights[i], height, lean: rng.range(12, 46), tier: rng.range(0.42, 0.6), inset: rng.range(28, 56),
        terraced: rng.chance(0.6),
      });
      left += share * weights[i] + canyon;
    }
    const wet = buttes.slice(1).map(() => rng.chance(0.4));
    const ramps = [];
    for (let i = 0; i < count - 1; i++) {
      const lower = rng.chance(0.5) ? buttes[i] : buttes[i + 1];
      if (wet[i] || !lower.terraced || !rng.chance(0.75)) continue;
      const wall = lower === buttes[i] ? lower.right : lower.left;
      ramps.push({ x0: wall + (lower === buttes[i] ? 1 : -1) * canyon * 0.85, x1: wall, top: lower.height * lower.tier });
    }
    const rise = x => {
      let best = floor + 7 * fbm(noise, x / 60, 2);
      for (let i = 0; i < count - 1; i++) if (wet[i] && x > buttes[i].right && x < buttes[i + 1].left) best = -30;
      for (const b of buttes) {
        const d = Math.min(x - b.left, b.right - x);
        if (d <= 0) continue;
        const wall = b.terraced
          ? Math.max(b.height * b.tier * smoothstep(0, b.lean, d), b.height * smoothstep(b.inset, b.inset + b.lean, d))
          : b.height * smoothstep(0, b.lean * 1.4, d);
        best = Math.max(best, wall + 3 * fbm(noise, x / 40, 2));
      }
      for (const r of ramps) {
        const k = (x - r.x0) / (r.x1 - r.x0);
        if (k > 0 && k < 1) best = Math.max(best, r.top * k);
      }
      return best * Math.pow(smoothstep(0, margin, x) * smoothstep(0, margin, t.w - x), 0.5);
    };
    fillHeightfield(t, x => (rise(x) > 4 ? waterY - rise(x) : Infinity), t.h);
    const wall = (b, side, y) => flankAt(t, (b.left + b.right) / 2, side, y, waterY);
    const surface = x => surfaceBelow(t, x, 0, waterY);
    buttes.forEach((b, i) => {
      for (let k = 0, bites = 2 + rng.int(3); k < bites; k++) {
        const y = waterY - floor - rng.range(0.3, 0.85) * (b.height - floor);
        const x = wall(b, rng.sign(), y);
        if (x > 0) fillEllipse(t, x, y, rng.range(16, 34), rng.range(26, 50), AIR);
      }
      for (let k = 0, bumps = 2 + rng.int(2); k < bumps; k++) {
        const x = rng.range(b.left + 40, b.right - 40);
        if (surface(x) > 0) fillEllipse(t, x, surface(x) + 1, rng.range(10, 20), rng.range(4, 8), DIRT);
      }
      if (rng.chance(0.45)) {
        const x = rng.chance(0.5) ? b.left + rng.range(60, 90) : b.right - rng.range(70, 100);
        if (surface(x) > 0) {
          const top = surface(x) - rng.range(28, 52);
          const width = rng.range(20, 28);
          fillRect(t, x, top, x + width, surface(x) + 6, DIRT);
          fillRect(t, x - 5, top - 7, x + width + 5, top + 4, DIRT);
        }
      }
      const side = rng.sign();
      const cave = wall(b, side, waterY - floor - 24);
      if (cave > 0 && !wet[side > 0 ? i : i - 1] && rng.chance(0.5)) {
        tunnel(t, rng, cave, waterY - floor - 24, cave - side * rng.range(50, 0.45 * (b.right - b.left)), waterY - floor - 24, rng.range(20, 26));
      }
    });
    for (let i = 0; i < count - 1; i++) {
      const lower = Math.min(buttes[i].height, buttes[i + 1].height);
      const middle = (buttes[i].right + buttes[i + 1].left) / 2;
      for (let s = 0, stairs = 2 + rng.int(2); !wet[i] && s < stairs && floor + 48 * (s + 1) < lower - 30; s++) {
        const fromLeft = (s + i) % 2 === 0;
        const y = waterY - floor - 48 * (s + 1) - rng.range(0, 10);
        const x = fromLeft ? wall(buttes[i], 1, y) : wall(buttes[i + 1], -1, y);
        const reach = rng.range(36, 52);
        if (x > 0) fillRect(t, fromLeft ? x - 8 : x - reach, y, fromLeft ? x + reach : x + 8, y + 14, DIRT);
      }
      if (canyon > 90 && rng.chance(wet[i] ? 0.7 : 0.45)) {
        const top = waterY - rng.range(0.45, 0.8) * lower;
        const half = rng.range(14, 22);
        const cap = half + rng.range(14, 20);
        const cx = middle + rng.range(-14, 14);
        fillRect(t, cx - half, top, cx + half, wet[i] ? waterY + 60 : waterY - floor + 6, DIRT);
        fillRect(t, cx - cap, top - 4, cx + cap, top + 10, DIRT);
      } else if (canyon <= 130 && rng.chance(0.5)) {
        const y = waterY - lower * rng.range(0.55, 0.78);
        const [from, to] = [wall(buttes[i], 1, y), wall(buttes[i + 1], -1, y)];
        if (from > 0 && to > from) arc(t, from - 8, y, to + 8, y, 22, 18);
      }
    }
    smooth(t, 1, 2);
  },

  // A jagged snow-capped range: sharp ridges, flat ice shelves jutting from the flanks and valley floors, an ice bridge, and an optional central chasm.
  peaks(t, rng, { waterY, gap = 0 }) {
    const noise = makeNoise(rng);
    const count = 5 + rng.int(2);
    const margin = 80;
    const summits = [];
    for (let i = 0; i < count; i++) {
      const c = lerp(margin, t.w - margin, (i + rng.range(0.3, 0.7)) / count);
      const taper = 0.55 + 0.45 * Math.sin((Math.PI * c) / t.w);
      summits.push({ c, h: rng.range(250, 410) * taper, w: rng.range(170, 250) });
    }
    const rise = x => {
      let best = 0;
      for (const s of summits) best = Math.max(best, s.h * Math.pow(Math.max(0, 1 - Math.abs(x - s.c) / s.w), 1.1));
      return best < 6 ? 0 : best + 24 * (ridged(noise, x / 80, 4) - 0.5) * smoothstep(6, 90, best);
    };
    fillHeightfield(t, x => (rise(x) > 10 ? waterY - rise(x) : Infinity), t.h);
    for (let i = 0; i < count - 1; i++) {
      let valley = summits[i].c;
      for (let x = summits[i].c; x < summits[i + 1].c; x += 4) if (rise(x) < rise(valley)) valley = x;
      const half = rng.range(26, 38);
      fillRect(t, valley - half, waterY - rise(valley) - rng.range(14, 24), valley + half, waterY, DIRT);
    }
    for (let k = 0, shelves = 3 + rng.int(2); k < shelves; k++) {
      const s = summits[rng.int(count)];
      const dir = rng.sign();
      const y = waterY - s.h * rng.range(0.38, 0.62);
      const x = flankAt(t, s.c, dir, y, waterY);
      if (x < 0) continue;
      const far = x + dir * rng.range(70, 125);
      fillRect(t, Math.min(x - dir * 10, far), y, Math.max(x - dir * 10, far), y + rng.range(11, 16), DIRT);
    }
    const i = rng.int(count - 1);
    const level = waterY - 0.55 * Math.min(summits[i].h, summits[i + 1].h);
    const from = flankAt(t, summits[i].c, 1, level, waterY);
    const to = flankAt(t, summits[i + 1].c, -1, level, waterY);
    if (from > 0 && to > from && to - from < 240) arc(t, from - 8, level, to + 8, level, 28, 16);
    if (gap > 0) {
      const middle = t.w / 2 + rng.range(-50, 50);
      for (let y = 0; y < waterY + 50; y++) {
        const wobble = 12 * noise(y / 37 + 5);
        fillRect(t, middle - gap / 2 + wobble, y, middle + gap / 2 + wobble * 0.7, y + 1, AIR);
      }
    }
    bedrock(t, waterY - 26);
    smooth(t, 1, 1);
  },

  // Gentle lunar plains pocked with round craters (a big one in the middle), half-buried boulders, alcoves and a few floating rocks.
  craters(t, rng, { waterY, gap }) {
    const noise = makeNoise(rng);
    const plain = rng.range(150, 185);
    const wide = (gap ?? rng.range(230, 300)) / 2;
    const bowls = [{ c: t.w / 2 + rng.range(-60, 60), r: wide, depth: Math.min(plain - 55, wide * rng.range(0.7, 0.9)) }];
    for (let made = 0, tries = 0; made < 6 && tries < 60; tries++) {
      const r = rng.range(42, 100);
      const c = rng.range(120, t.w - 120);
      if (bowls.some(b => Math.abs(b.c - c) < (b.r + r) * 0.9)) continue;
      bowls.push({ c, r, depth: Math.min(plain - 70, r * rng.range(0.45, 0.7)) });
      made++;
    }
    const rise = x => {
      let h = plain + 22 * fbm(noise, x / 240, 3);
      for (const b of bowls) {
        const a = Math.abs(x - b.c) / b.r;
        h -= b.depth * (1 - smoothstep(0.3, 1, a));
        h += b.depth * 0.32 * Math.exp(-(((a - 1.08) / 0.22) ** 2));
      }
      return h * Math.pow(smoothstep(0, 120, x) * smoothstep(0, 120, t.w - x), 0.6);
    };
    fillHeightfield(t, x => waterY - rise(x), t.h);
    const top = x => surfaceBelow(t, x, 0, waterY);
    for (let k = 0; k < 5; k++) {
      const x = rng.range(100, t.w - 100);
      if (top(x) > 0) fillCircle(t, x, top(x) + 3, rng.range(10, 24), DIRT);
    }
    for (let k = 0; k < 3; k++) {
      const x = rng.range(200, t.w - 200);
      if (top(x) > 0) fillEllipse(t, x, top(x) - rng.range(90, 150), rng.range(24, 40), rng.range(9, 14), DIRT);
    }
    for (const side of [-1, 1]) {
      const x = bowls[0].c + side * bowls[0].r * 0.78;
      if (top(x) > 0) fillEllipse(t, x - side * 4, top(x) + 22, 26, 15, AIR);
    }
    smooth(t, 1, 1);
  },

  // Basalt islands of stepped columns separated by wide lava gaps, a central volcanic cone with a crater and vent, spires and stepping slabs.
  forge(t, rng, { waterY, gap, islands }) {
    const noise = makeNoise(rng);
    const count = islands ?? 3;
    const lava = gap ?? rng.range(120, 170);
    const margin = 70;
    const weights = Array.from({ length: count }, () => rng.range(0.85, 1.2));
    const share = (t.w - margin * 2 - lava * (count - 1)) / weights.reduce((a, b) => a + b, 0);
    const lands = [];
    let left = margin;
    for (let i = 0; i < count; i++) {
      lands.push({ left, right: left + share * weights[i], height: rng.range(120, 200) });
      left += share * weights[i] + lava;
    }
    for (const s of lands) {
      let level = s.height;
      for (let x = s.left; x < s.right;) {
        const width = Math.min(s.right - x, rng.range(16, 34));
        const edge = Math.min(x - s.left, s.right - x - width);
        const target = s.height * (0.35 + 0.65 * smoothstep(0, 140, edge)) + 10 * fbm(noise, x / 120, 2);
        if (rng.chance(0.55)) level = Math.round(target / 5) * 5;
        else if (rng.chance(0.3)) level += rng.range(-9, 9);
        fillRect(t, x, waterY - level, x + width, t.h, DIRT);
        x += width;
      }
    }
    const centre = lands.reduce((best, s) => (Math.abs(s.left + s.right - t.w) < Math.abs(best.left + best.right - t.w) ? s : best));
    const mid = (centre.left + centre.right) / 2;
    const coneH = rng.range(230, 300);
    const coneW = Math.min((centre.right - centre.left) / 2 - 8, rng.range(190, 240));
    for (let x = Math.ceil(mid - coneW); x < mid + coneW; x++) {
      const k = Math.pow(1 - Math.abs(x - mid) / coneW, 1.2);
      const bumps = 9 * (ridged(noise, x / 40, 3) - 0.5);
      fillRect(t, x, waterY - centre.height * 0.8 - coneH * k - bumps, x + 1, waterY, DIRT);
    }
    const summit = waterY - centre.height * 0.8 - coneH;
    fillEllipse(t, mid, summit + 8, 44, 30, AIR);
    tunnel(t, rng, mid, summit + 24, mid + rng.sign() * coneW * 0.55, waterY - centre.height - coneH * 0.25, 12);
    for (const s of lands) {
      for (const x of [s.left + rng.range(4, 20), s.right - rng.range(16, 32)]) {
        if (rng.chance(0.7)) fillRect(t, x, waterY - s.height * 0.35 - rng.range(50, 110), x + rng.range(12, 18), waterY, DIRT);
      }
    }
    for (let i = 0; i < count - 1; i++) {
      if (!rng.chance(0.75)) continue;
      const half = rng.range(22, 32);
      const cx = (lands[i].right + lands[i + 1].left) / 2 + rng.range(-12, 12);
      const y = waterY - rng.range(30, 70);
      fillRect(t, cx - half, y, cx + half, y + 14, DIRT);
    }
    bedrock(t, waterY - 30);
  },

  // Rolling meadow hills split by a river, crossed by a humpback wooden bridge and stepping stones, with undercut banks and a burrow.
  river(t, rng, { waterY, gap, bridge = true, stones }) {
    const noise = makeNoise(rng);
    const phase = rng.range(0, 6);
    const width = gap ?? rng.range(150, 200);
    const centre = t.w / 2 + rng.range(-80, 80);
    const count = stones ?? 3 + rng.int(3);
    const rocks = [];
    for (let i = 0; i < count; i++) {
      rocks.push({ c: centre - width / 2 + (width * (i + rng.range(0.25, 0.75))) / count, r: rng.range(14, 24), h: rng.range(10, 24) });
    }
    const hills = x => 175 + 50 * Math.sin(x / 230 + phase) + 22 * Math.sin(x / 83 + phase * 1.7) + 34 * fbm(noise, x / 150, 3);
    const rise = x => {
      const land = Math.pow(smoothstep(40, 190, x) * smoothstep(40, 190, t.w - x), 0.55);
      const bank = smoothstep(-24, 10, Math.abs(x - centre) - width / 2);
      let best = lerp(-40, lerp(-30, hills(x), bank), land);
      for (const r of rocks) {
        const u = (x - r.c) / r.r;
        if (Math.abs(u) < 1) best = Math.max(best, r.h * Math.sqrt(1 - u * u));
      }
      return best;
    };
    fillHeightfield(t, x => (waterY - rise(x) < waterY + 6 ? waterY - rise(x) : Infinity), t.h);
    const xl = centre - width / 2 - 14;
    const xr = centre + width / 2 + 14;
    for (const x of [xl + 8, xr - 8]) fillEllipse(t, x, waterY - 14, 34, 18, AIR);
    if (bridge) {
      const yl = surfaceBelow(t, xl - 14, 0, waterY);
      const yr = surfaceBelow(t, xr + 14, 0, waterY);
      if (yl > 0 && yr > 0) {
        arc(t, xl - 14, yl + 5, xr + 14, yr + 5, 14, 9, PLANK);
        for (const k of [0.3, 0.7]) {
          const y = lerp(yl, yr, k) - 14 * 4 * k * (1 - k) + 9;
          fillRect(t, lerp(xl - 14, xr + 14, k) - 3, y, lerp(xl - 14, xr + 14, k) + 3, waterY + 20, PLANK);
        }
      }
    }
    const x0 = rng.chance(0.5) ? rng.range(240, 460) : rng.range(t.w - 700, t.w - 480);
    const depth = surfaceBelow(t, x0, 0, waterY) + 62;
    tunnel(t, rng, x0, depth, x0 + 190, depth + rng.range(-8, 8), 15);
    tunnel(t, rng, x0, surfaceBelow(t, x0, 0, waterY) - 14, x0, depth, 14);
    smooth(t, 1, 2);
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

