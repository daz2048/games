import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELD_RANGE, FIELD_SCALE, buildWalls, createField, decodeDistance, updateField } from '../render/terrain-field.js';
import { ROCK, carveCircle, createTerrain, fillRect, takeDirty } from '../sim/terrain.js';

const ground = (w = 300, h = 200, top = 100) => {
  const t = createTerrain(w, h);
  fillRect(t, 0, top, w, h);
  takeDirty(t);
  return t;
};

test('the distance field measures depth below the surface and height above it', () => {
  const t = ground();
  const field = createField(t.w, t.h);
  updateField(field, t.cells);
  for (const depth of [3, 8, 14, 20]) {
    assert.ok(Math.abs(decodeDistance(field, 150, 100 + depth) - depth) <= 2.2, `inside ${depth}`);
    assert.ok(Math.abs(decodeDistance(field, 150, 100 - depth) + depth) <= 2.2, `outside ${depth}`);
  }
  assert.ok(decodeDistance(field, 150, 190) > FIELD_RANGE - 1, 'clamped deep inside');
  assert.ok(decodeDistance(field, 150, 10) < -(FIELD_RANGE - 1), 'clamped far outside');
});

test('a partial update gives exactly what a full rebuild would', () => {
  const t = ground();
  fillRect(t, 20, 40, 60, 100, ROCK);
  takeDirty(t);
  const partial = createField(t.w, t.h);
  updateField(partial, t.cells);
  carveCircle(t, 150, 110, 40, { rough: 0.1, seed: 5, scorch: 8 });
  const dirty = takeDirty(t);
  const touched = updateField(partial, t.cells, dirty);
  const full = createField(t.w, t.h);
  updateField(full, t.cells);
  assert.deepEqual(partial.data, full.data);
  assert.ok(touched.x1 - touched.x0 < partial.fw - 1, 'only a window was recomputed');
  assert.ok(decodeDistance(full, 150, 110) < -10, 'the crater centre is open air');
});

test('scorch and bedrock are stored in their own channels', () => {
  const t = ground();
  fillRect(t, 200, 100, 240, 200, ROCK);
  carveCircle(t, 80, 120, 30, { rough: 0, scorch: 10 });
  takeDirty(t);
  const field = createField(t.w, t.h);
  updateField(field, t.cells);
  const at = (x, y, channel) => field.data[(Math.floor(y / FIELD_SCALE) * field.fw + Math.floor(x / FIELD_SCALE)) * 4 + channel];
  assert.ok(at(80, 153, 1) > 128, 'scorch near the crater rim');
  assert.equal(at(150, 160, 1), 0);
  assert.ok(at(220, 150, 2) > 200, 'bedrock channel');
  assert.equal(at(100, 150, 2), 0);
});

test('walls follow the contour, face the air and span the slab depth', () => {
  const t = createTerrain(200, 200);
  fillRect(t, 50, 80, 150, 200);
  const hole = { x: 100, y: 140 };
  carveCircle(t, hole.x, hole.y, 20, { rough: 0, scorch: 0 });
  takeDirty(t);
  const walls = buildWalls(t.cells, t.w, t.h, { x0: 0, y0: 0, x1: 199, y1: 199 }, { front: 20, back: -120 });
  assert.ok(walls.positions.length > 600);
  assert.equal(walls.positions.length, walls.normals.length);
  assert.equal(walls.positions.length, walls.materials.length);
  let facingAir = 0;
  let wrong = 0;
  for (let i = 0; i < walls.positions.length; i += 18) {
    const [ax, ay, az, bx, by, bz, , , cz] = walls.positions.slice(i, i + 9);
    assert.ok(az === 20 && bz === 20 && cz === -120);
    const mx = (ax + bx) / 2;
    const my = -(ay + by) / 2;
    const e1 = [bx - ax, by - ay, bz - az];
    const e2 = [0, 0, cz - az];
    const nx = e1[1] * e2[2];
    const ny = -e1[0] * e2[2];
    const probeX = mx + Math.sign(nx || 0) * 2;
    const probeY = my - Math.sign(ny || 0) * 2;
    const solid = t.cells[Math.round(probeY) * t.w + Math.round(probeX)] !== 0;
    if (solid) wrong++; else facingAir++;
  }
  assert.ok(facingAir > 40);
  assert.ok(wrong <= facingAir * 0.03, `${wrong} faces point into the ground`);
  const insideHole = [];
  for (let i = 0; i < walls.positions.length; i += 18) {
    const mx = (walls.positions[i] + walls.positions[i + 3]) / 2;
    const my = -(walls.positions[i + 1] + walls.positions[i + 4]) / 2;
    if (Math.hypot(mx - hole.x, my - hole.y) < 24) insideHole.push(i);
  }
  assert.ok(insideHole.length > 20, 'the crater has walls');
});

test('walls can be built for just one window of the map', () => {
  const t = ground(400, 200, 100);
  fillRect(t, 100, 60, 140, 100);
  takeDirty(t);
  const all = buildWalls(t.cells, t.w, t.h, { x0: 0, y0: 0, x1: 399, y1: 199 });
  const part = buildWalls(t.cells, t.w, t.h, { x0: 0, y0: 0, x1: 128, y1: 199 });
  assert.ok(part.positions.length > 0 && part.positions.length < all.positions.length);
  for (let i = 0; i < part.positions.length; i += 3) assert.ok(part.positions[i] <= 132);
});
