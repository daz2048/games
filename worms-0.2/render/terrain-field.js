// Pure maths that turns the 1-unit terrain mask into what the 3D view needs: a half-resolution signed
// distance field for shading the front face, and extruded contour walls for the sides. No Three.js here,
// so everything can be tested in Node.
import { AIR, PLANK, ROCK, SCORCH } from '#sim/terrain';

export const FIELD_SCALE = 2;
export const FIELD_RANGE = 24;
const INF = 1e12;

export function createField(w, h) {
  const fw = Math.ceil(w / FIELD_SCALE);
  const fh = Math.ceil(h / FIELD_SCALE);
  return { w, h, fw, fh, data: new Uint8Array(fw * fh * 4) };
}

// Squared distance to the nearest zero in `f` (Felzenszwalb & Huttenlocher), one row or column.
function transform1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

function edt(binary, w, h, wantSolid) {
  const grid = new Float64Array(w * h);
  for (let i = 0; i < grid.length; i++) grid[i] = (binary[i] === 1) === wantSolid ? 0 : INF;
  const size = Math.max(w, h);
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const v = new Int32Array(size);
  const z = new Float64Array(size + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    transform1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    transform1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x];
  }
  return grid;
}

// Recomputes the field for a rectangle of mask cells (the whole map when `rect` is omitted).
// Returns the texel rectangle that changed, for partial texture uploads.
export function updateField(field, mask, rect = null) {
  const reach = Math.ceil(FIELD_RANGE / FIELD_SCALE) + 1;
  // `changed` is every texel whose value can differ; the window adds enough border to measure them exactly.
  const cx0 = rect ? Math.max(0, Math.floor(rect.x0 / FIELD_SCALE) - reach) : 0;
  const cy0 = rect ? Math.max(0, Math.floor(rect.y0 / FIELD_SCALE) - reach) : 0;
  const cx1 = rect ? Math.min(field.fw - 1, Math.floor(rect.x1 / FIELD_SCALE) + reach) : field.fw - 1;
  const cy1 = rect ? Math.min(field.fh - 1, Math.floor(rect.y1 / FIELD_SCALE) + reach) : field.fh - 1;
  const tx0 = Math.max(0, cx0 - reach);
  const ty0 = Math.max(0, cy0 - reach);
  const tx1 = Math.min(field.fw - 1, cx1 + reach);
  const ty1 = Math.min(field.fh - 1, cy1 + reach);
  const ww = tx1 - tx0 + 1;
  const wh = ty1 - ty0 + 1;
  const binary = new Uint8Array(ww * wh);
  const scorch = new Uint8Array(ww * wh);
  const rock = new Uint8Array(ww * wh);
  const plank = new Uint8Array(ww * wh);
  for (let ty = 0; ty < wh; ty++) {
    for (let tx = 0; tx < ww; tx++) {
      let solid = 0;
      let sc = 0;
      let rk = 0;
      let pl = 0;
      for (let dy = 0; dy < FIELD_SCALE; dy++) {
        const y = (ty0 + ty) * FIELD_SCALE + dy;
        if (y >= field.h) continue;
        for (let dx = 0; dx < FIELD_SCALE; dx++) {
          const x = (tx0 + tx) * FIELD_SCALE + dx;
          if (x >= field.w) continue;
          const cell = mask[y * field.w + x];
          if (cell === AIR) continue;
          solid++;
          if (cell === SCORCH) sc++;
          else if (cell === ROCK) rk++;
          else if (cell === PLANK) pl++;
        }
      }
      const i = ty * ww + tx;
      binary[i] = solid * 2 >= FIELD_SCALE * FIELD_SCALE ? 1 : 0;
      const total = Math.max(1, solid);
      scorch[i] = Math.round((sc / total) * 255);
      rock[i] = Math.round((rk / total) * 255);
      plank[i] = Math.round((pl / total) * 255);
    }
  }
  const inside = edt(binary, ww, wh, false);
  const outside = edt(binary, ww, wh, true);
  const signed = new Float32Array(ww * wh);
  for (let i = 0; i < signed.length; i++) signed[i] = (binary[i] ? Math.sqrt(inside[i]) - 0.5 : -(Math.sqrt(outside[i]) - 0.5)) * FIELD_SCALE;
  // A light blur rounds the half-resolution staircase so the surface contour looks smooth.
  const at = (x, y) => signed[Math.max(0, Math.min(wh - 1, y)) * ww + Math.max(0, Math.min(ww - 1, x))];
  for (let gy = cy0; gy <= cy1; gy++) {
    for (let gx = cx0; gx <= cx1; gx++) {
      const x = gx - tx0;
      const y = gy - ty0;
      const sd = (at(x, y) * 4 + (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) * 2 + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) / 16;
      const i = y * ww + x;
      const o = (gy * field.fw + gx) * 4;
      field.data[o] = Math.max(0, Math.min(255, Math.round((0.5 + sd / (2 * FIELD_RANGE)) * 255)));
      field.data[o + 1] = scorch[i];
      field.data[o + 2] = rock[i];
      field.data[o + 3] = plank[i];
    }
  }
  return { x0: cx0, y0: cy0, x1: cx1, y1: cy1 };
}

export function decodeDistance(field, x, y) {
  const tx = Math.min(field.fw - 1, Math.max(0, Math.floor(x / FIELD_SCALE)));
  const ty = Math.min(field.fh - 1, Math.max(0, Math.floor(y / FIELD_SCALE)));
  return (field.data[(ty * field.fw + tx) * 4] / 255 - 0.5) * 2 * FIELD_RANGE;
}

// ---------------------------------------------------------------------------------------------
// Contour walls (marching squares) -----------------------------------------------------------

const STEP = 2;

function corner(mask, w, h, gx, gy) {
  let count = 0;
  for (let dy = -1; dy <= 0; dy++) {
    const y = gy * STEP + dy;
    if (y < 0 || y >= h) continue;
    for (let dx = -1; dx <= 0; dx++) {
      const x = gx * STEP + dx;
      if (x >= 0 && x < w && mask[y * w + x] !== AIR) count++;
    }
  }
  return count / 4;
}

// Outward (towards air) direction and surface material mix from the solid cells around a point.
function outward(mask, w, h, x, y, out) {
  let sx = 0;
  let sy = 0;
  let solid = 0;
  let scorch = 0;
  let rock = 0;
  let plank = 0;
  const cx = Math.round(x);
  const cy = Math.round(y);
  for (let dy = -3; dy <= 3; dy++) {
    const yy = cy + dy;
    if (yy < 0 || yy >= h) continue;
    for (let dx = -3; dx <= 3; dx++) {
      const xx = cx + dx;
      if (xx < 0 || xx >= w || dx * dx + dy * dy > 10) continue;
      const cell = mask[yy * w + xx];
      if (cell === AIR) continue;
      sx += dx;
      sy += dy;
      solid++;
      if (cell === SCORCH) scorch++;
      else if (cell === ROCK) rock++;
      else if (cell === PLANK) plank++;
    }
  }
  const length = Math.hypot(sx, sy);
  out.x = length > 1e-6 ? -sx / length : 0;
  out.y = length > 1e-6 ? -sy / length : -1;
  const total = Math.max(1, solid);
  out.scorch = scorch / total;
  out.rock = rock / total;
  out.plank = plank / total;
}

const EDGES = [
  [], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]],
  [[2, 3]], [[0, 2]], [[0, 3], [2, 1]], [[1, 2]], [[1, 3]], [[0, 1]], [[3, 0]], [],
];

// Builds the wall quads for a rectangle of the map (in mask units). Returns flat arrays in world space:
// x right, y up (mask rows are flipped), z from `front` to `back`.
export function buildWalls(mask, w, h, rect, { front = 20, back = -120 } = {}) {
  const gx0 = Math.max(0, Math.floor(rect.x0 / STEP));
  const gy0 = Math.max(0, Math.floor(rect.y0 / STEP));
  const gx1 = Math.min(Math.ceil(w / STEP), Math.ceil(rect.x1 / STEP));
  const gy1 = Math.min(Math.ceil(h / STEP), Math.ceil(rect.y1 / STEP));
  const columns = gx1 - gx0 + 1;
  const rows = gy1 - gy0 + 1;
  const values = new Float32Array(columns * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) values[j * columns + i] = corner(mask, w, h, gx0 + i, gy0 + j);
  const positions = [];
  const normals = [];
  const materials = [];
  const tmp = { x: 0, y: 0, scorch: 0, rock: 0, plank: 0 };
  const point = (edge, i, j, tl, tr, br, bl) => {
    const x0 = (gx0 + i) * STEP;
    const y0 = (gy0 + j) * STEP;
    let a;
    let b;
    let ax;
    let ay;
    let bx;
    let by;
    if (edge === 0) { a = tl; b = tr; ax = x0; ay = y0; bx = x0 + STEP; by = y0; }
    else if (edge === 1) { a = tr; b = br; ax = x0 + STEP; ay = y0; bx = x0 + STEP; by = y0 + STEP; }
    else if (edge === 2) { a = bl; b = br; ax = x0; ay = y0 + STEP; bx = x0 + STEP; by = y0 + STEP; }
    else { a = tl; b = bl; ax = x0; ay = y0; bx = x0; by = y0 + STEP; }
    const t = a === b ? 0.5 : (0.5 - a) / (b - a);
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  };
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const tl = values[j * columns + i];
      const tr = values[j * columns + i + 1];
      const br = values[(j + 1) * columns + i + 1];
      const bl = values[(j + 1) * columns + i];
      const index = (tl >= 0.5 ? 1 : 0) | (tr >= 0.5 ? 2 : 0) | (br >= 0.5 ? 4 : 0) | (bl >= 0.5 ? 8 : 0);
      for (const [e0, e1] of EDGES[index]) {
        const [x0, y0] = point(e0, i, j, tl, tr, br, bl);
        const [x1, y1] = point(e1, i, j, tl, tr, br, bl);
        if (x0 === x1 && y0 === y1) continue;
        outward(mask, w, h, x0, y0, tmp);
        const n0x = tmp.x;
        const n0y = tmp.y;
        const m0 = [tmp.scorch, tmp.rock, tmp.plank];
        outward(mask, w, h, x1, y1, tmp);
        const n1x = tmp.x;
        const n1y = tmp.y;
        const m1 = [tmp.scorch, tmp.rock, tmp.plank];
        // World space: y is up. The quad's front-facing normal is the left perpendicular of A -> B.
        let ax = x0;
        let ay = -y0;
        let bx = x1;
        let by = -y1;
        let anx = n0x;
        let any = -n0y;
        let bnx = n1x;
        let bny = -n1y;
        let ma = m0;
        let mb = m1;
        const left = [-(by - ay), bx - ax];
        if (left[0] * (anx + bnx) + left[1] * (any + bny) < 0) {
          [ax, bx] = [bx, ax];
          [ay, by] = [by, ay];
          [anx, bnx] = [bnx, anx];
          [any, bny] = [bny, any];
          [ma, mb] = [mb, ma];
        }
        positions.push(ax, ay, front, bx, by, front, ax, ay, back, bx, by, front, bx, by, back, ax, ay, back);
        normals.push(anx, any, 0, bnx, bny, 0, anx, any, 0, bnx, bny, 0, bnx, bny, 0, anx, any, 0);
        materials.push(...ma, ...mb, ...ma, ...mb, ...mb, ...ma);
      }
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), materials: new Float32Array(materials) };
}
