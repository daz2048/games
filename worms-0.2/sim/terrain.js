// The destructible battlefield: a byte mask with one cell per world unit. It is the single source of
// truth for physics; the renderers only read it.
export const AIR = 0;
export const DIRT = 1;
export const SCORCH = 2;
export const ROCK = 3;
export const PLANK = 4;

export function createTerrain(w, h) {
  return { w, h, cells: new Uint8Array(w * h), version: 0, dirty: null };
}

export function cloneTerrain(t) {
  return { w: t.w, h: t.h, cells: t.cells.slice(), version: t.version, dirty: t.dirty ? { ...t.dirty } : null };
}

export function cellAt(t, x, y) {
  if (x < 0 || y < 0 || x >= t.w || y >= t.h) return AIR;
  return t.cells[(y | 0) * t.w + (x | 0)];
}

export function solidAt(t, x, y) {
  if (x < 0 || y < 0 || x >= t.w || y >= t.h) return false;
  return t.cells[(y | 0) * t.w + (x | 0)] !== AIR;
}

export function markDirty(t, x0, y0, x1, y1) {
  x0 = Math.max(0, Math.floor(x0));
  y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(t.w - 1, Math.ceil(x1));
  y1 = Math.min(t.h - 1, Math.ceil(y1));
  if (x1 < x0 || y1 < y0) return;
  const d = t.dirty;
  if (!d) t.dirty = { x0, y0, x1, y1 };
  else {
    d.x0 = Math.min(d.x0, x0);
    d.y0 = Math.min(d.y0, y0);
    d.x1 = Math.max(d.x1, x1);
    d.y1 = Math.max(d.y1, y1);
  }
  t.version++;
}

export function takeDirty(t) {
  const d = t.dirty;
  t.dirty = null;
  return d;
}

function jaggedProfile(seed, rough) {
  const bins = new Float32Array(24);
  let s = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < bins.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    bins[i] = 1 + (s / 4294967296 - 0.5) * 2 * rough;
  }
  return bins;
}

// Removes a roughly circular bite and scorches the surface just beyond it.
// Bedrock is indestructible. Returns the number of cells removed.
export function carveCircle(t, cx, cy, r, { rough = 0.06, scorch = 7, seed = 0 } = {}) {
  const reach = Math.ceil(r * (1 + rough) + scorch + 1);
  const x0 = Math.max(0, Math.floor(cx - reach));
  const x1 = Math.min(t.w - 1, Math.ceil(cx + reach));
  const y0 = Math.max(0, Math.floor(cy - reach));
  const y1 = Math.min(t.h - 1, Math.ceil(cy + reach));
  const bins = jaggedProfile(seed, rough);
  const step = bins.length / (Math.PI * 2);
  let removed = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * t.w + x;
      const cell = t.cells[i];
      if (cell === AIR || cell === ROCK) continue;
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > reach) continue;
      const angle = (Math.atan2(dy, dx) + Math.PI) * step;
      const k = Math.floor(angle) % bins.length;
      const blend = angle - Math.floor(angle);
      const edge = r * (bins[k] * (1 - blend) + bins[(k + 1) % bins.length] * blend);
      if (d <= edge) {
        t.cells[i] = AIR;
        removed++;
      } else if (scorch > 0 && d <= edge + scorch && cell === DIRT) t.cells[i] = SCORCH;
    }
  }
  markDirty(t, x0, y0, x1, y1);
  return removed;
}

export function fillCircle(t, cx, cy, r, material = DIRT) {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(t.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(t.h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) t.cells[y * t.w + x] = material;
    }
  }
  markDirty(t, x0, y0, x1, y1);
}

export function fillEllipse(t, cx, cy, rx, ry, material = DIRT) {
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(t.w - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(t.h - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) t.cells[y * t.w + x] = material;
    }
  }
  markDirty(t, x0, y0, x1, y1);
}

export function fillRect(t, x0, y0, x1, y1, material = DIRT) {
  const ax = Math.max(0, Math.floor(Math.min(x0, x1)));
  const bx = Math.min(t.w - 1, Math.ceil(Math.max(x0, x1)) - 1);
  const ay = Math.max(0, Math.floor(Math.min(y0, y1)));
  const by = Math.min(t.h - 1, Math.ceil(Math.max(y0, y1)) - 1);
  for (let y = ay; y <= by; y++) t.cells.fill(material, y * t.w + ax, y * t.w + bx + 1);
  markDirty(t, ax, ay, bx, by);
}

// A thick line (a bridge plank). Only air cells are filled, so it never replaces bedrock.
export function fillSegment(t, x0, y0, x1, y1, thickness, material = PLANK) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSquared = dx * dx + dy * dy;
  const half = thickness / 2;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - half));
  const maxX = Math.min(t.w - 1, Math.ceil(Math.max(x0, x1) + half));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - half));
  const maxY = Math.min(t.h - 1, Math.ceil(Math.max(y0, y1) + half));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const along = lengthSquared ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / lengthSquared)) : 0;
      if (Math.hypot(px - (x0 + dx * along), py - (y0 + dy * along)) <= half && t.cells[y * t.w + x] === AIR) {
        t.cells[y * t.w + x] = material;
      }
    }
  }
  markDirty(t, minX, minY, maxX, maxY);
}

const offsetCache = new Map();

// Sample points for a circle: its centre, a half-radius ring and the rim.
function circleOffsets(r) {
  const key = Math.round(r * 4);
  let list = offsetCache.get(key);
  if (!list) {
    const rim = Math.max(12, Math.ceil((Math.PI * 2 * r) / 2.4));
    const inner = Math.max(6, Math.ceil(rim / 2));
    const points = [0, 0];
    for (let i = 0; i < rim; i++) points.push(Math.cos((i / rim) * Math.PI * 2) * r, Math.sin((i / rim) * Math.PI * 2) * r);
    for (let i = 0; i < inner; i++) points.push(Math.cos(((i + 0.5) / inner) * Math.PI * 2) * r * 0.5, Math.sin(((i + 0.5) / inner) * Math.PI * 2) * r * 0.5);
    list = new Float32Array(points);
    offsetCache.set(key, list);
  }
  return list;
}

export function overlaps(t, x, y, r) {
  const o = circleOffsets(r);
  const { w, h, cells } = t;
  for (let i = 0; i < o.length; i += 2) {
    const px = x + o[i];
    const py = y + o[i + 1];
    if (px >= 0 && py >= 0 && px < w && py < h && cells[(py | 0) * w + (px | 0)] !== AIR) return true;
  }
  return false;
}

// Fills `out` with the outward normal (away from the solid cells touched by the circle) and the hit count.
export function contact(t, x, y, r, out = { nx: 0, ny: -1, count: 0 }) {
  const o = circleOffsets(r);
  const { w, h, cells } = t;
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (let i = 0; i < o.length; i += 2) {
    const px = x + o[i];
    const py = y + o[i + 1];
    if (px >= 0 && py >= 0 && px < w && py < h && cells[(py | 0) * w + (px | 0)] !== AIR) {
      sx += o[i];
      sy += o[i + 1];
      count++;
    }
  }
  out.count = count;
  const length = Math.hypot(sx, sy);
  if (length > 1e-6) {
    out.nx = -sx / length;
    out.ny = -sy / length;
  } else {
    out.nx = 0;
    out.ny = -1;
  }
  return out;
}

// Surface normal near a point, from the solid density in a small window.
export function normalAt(t, x, y, radius = 5, out = { nx: 0, ny: -1 }) {
  let sx = 0;
  let sy = 0;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= radius * radius && solidAt(t, cx + dx, cy + dy)) {
        sx += dx;
        sy += dy;
      }
    }
  }
  const length = Math.hypot(sx, sy);
  out.nx = length > 1e-6 ? -sx / length : 0;
  out.ny = length > 1e-6 ? -sy / length : -1;
  return out;
}

// First solid cell at or below startY that has air directly above it; -1 when there is none.
export function surfaceBelow(t, x, startY = 0, endY = t.h - 1) {
  const cx = Math.floor(x);
  if (cx < 0 || cx >= t.w) return -1;
  let y = Math.max(0, Math.floor(startY));
  let airAbove = y === 0 || !solidAt(t, cx, y - 1);
  for (; y <= Math.min(endY, t.h - 1); y++) {
    const solid = t.cells[y * t.w + cx] !== AIR;
    if (solid && airAbove) return y;
    airAbove = !solid;
  }
  return -1;
}

export function countSolid(t) {
  let count = 0;
  for (let i = 0; i < t.cells.length; i++) if (t.cells[i] !== AIR) count++;
  return count;
}

// Removes separate lumps smaller than `minimum` cells (stray specks after carving or generation).
export function removeSpecks(t, minimum) {
  const { w, h, cells } = t;
  const seen = new Uint8Array(w * h);
  const stack = [];
  let removed = 0;
  for (let start = 0; start < cells.length; start++) {
    if (cells[start] === AIR || seen[start]) continue;
    const members = [];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      members.push(i);
      const x = i % w;
      const y = (i / w) | 0;
      if (x > 0 && cells[i - 1] !== AIR && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && cells[i + 1] !== AIR && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && cells[i - w] !== AIR && !seen[i - w]) { seen[i - w] = 1; stack.push(i - w); }
      if (y < h - 1 && cells[i + w] !== AIR && !seen[i + w]) { seen[i + w] = 1; stack.push(i + w); }
    }
    if (members.length < minimum) {
      for (const i of members) cells[i] = AIR;
      removed += members.length;
    }
  }
  if (removed) markDirty(t, 0, 0, w - 1, h - 1);
  return removed;
}

// Majority smoothing rounds the stair-steps and pinholes that layered generation leaves behind.
// Cells whose neighbourhood is uniform cannot change, so they are skipped quickly.
export function smooth(t, passes = 1, radius = 2) {
  const { w, h } = t;
  const limit = ((radius * 2 + 1) ** 2) / 2;
  for (let pass = 0; pass < passes; pass++) {
    const source = t.cells.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const here = source[i] !== AIR;
        const left = x >= radius ? source[i - radius] !== AIR : here;
        const right = x < w - radius ? source[i + radius] !== AIR : here;
        const up = y >= radius ? source[i - radius * w] !== AIR : here;
        const down = y < h - radius ? source[i + radius * w] !== AIR : here;
        if (left === here && right === here && up === here && down === here) continue;
        if (source[i] === ROCK) continue;
        let solid = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -radius; dx <= radius; dx++) {
            const xx = x + dx;
            if (xx >= 0 && xx < w && source[yy * w + xx] !== AIR) solid++;
          }
        }
        if (solid > limit) { if (!here) t.cells[i] = DIRT; } else if (solid < limit && here) t.cells[i] = AIR;
      }
    }
  }
  markDirty(t, 0, 0, w - 1, h - 1);
}
