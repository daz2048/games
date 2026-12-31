import assert from 'node:assert/strict';
import test from 'node:test';
import { RECIPE_IDS, findStandable, generateTerrain } from '../sim/mapgen.js';
import {
  AIR, DIRT, ROCK, carveCircle, contact, countSolid, createTerrain, fillRect, fillSegment, normalAt, overlaps, removeSpecks, smooth,
  solidAt, surfaceBelow, takeDirty,
} from '../sim/terrain.js';

const flat = (w = 200, h = 120, top = 80) => {
  const t = createTerrain(w, h);
  fillRect(t, 0, top, w, h);
  takeDirty(t);
  return t;
};

test('carving removes a bite, scorches the rim, spares bedrock and reports the dirty area', () => {
  const t = flat();
  fillRect(t, 90, 100, 110, 120, ROCK);
  takeDirty(t);
  const removed = carveCircle(t, 100, 90, 20, { rough: 0, scorch: 6 });
  assert.ok(removed > 600 && removed < 1400);
  assert.equal(solidAt(t, 100, 90), false);
  assert.equal(solidAt(t, 100, 105), true, 'bedrock below the crater must survive');
  assert.equal(t.cells[105 * t.w + 100], ROCK);
  assert.equal(t.cells[90 * t.w + 123], 2, 'cells just beyond the crater are scorched');
  assert.equal(t.cells[90 * t.w + 130], DIRT, 'cells further out are untouched');
  const dirty = takeDirty(t);
  assert.ok(dirty.x0 <= 74 && dirty.x1 >= 126 && dirty.y0 <= 64);
  assert.equal(takeDirty(t), null);
});

test('jagged craters still cover the requested radius', () => {
  const t = flat();
  carveCircle(t, 100, 100, 30, { rough: 0.08, seed: 9, scorch: 0 });
  for (const angle of [0, 1, 2, 3, 4, 5]) {
    assert.equal(solidAt(t, 100 + Math.cos(angle) * 24, 100 + Math.sin(angle) * 24), false);
  }
});

test('circle probes find the floor, report its normal and ignore open air', () => {
  const t = flat();
  assert.equal(overlaps(t, 100, 60, 9), false);
  assert.equal(overlaps(t, 100, 74, 9), true);
  const hit = contact(t, 100, 74, 9);
  assert.ok(hit.count > 0);
  assert.ok(Math.abs(hit.nx) < 0.05 && hit.ny < -0.95);
  const wall = createTerrain(100, 100);
  fillRect(wall, 50, 0, 100, 100);
  const side = contact(wall, 44, 50, 9);
  assert.ok(side.nx < -0.9 && Math.abs(side.ny) < 0.2);
  assert.ok(normalAt(t, 100, 80, 5).ny < -0.7);
});

test('surfaceBelow returns the first surface and skips overhangs correctly', () => {
  const t = flat();
  assert.equal(surfaceBelow(t, 50, 0), 80);
  fillRect(t, 40, 20, 60, 30);
  assert.equal(surfaceBelow(t, 50, 0), 20);
  assert.equal(surfaceBelow(t, 50, 31), 80);
  assert.equal(surfaceBelow(t, -5, 0), -1);
});

test('specks are removed and bridges are drawn only over air', () => {
  const t = flat();
  fillRect(t, 20, 10, 24, 14);
  assert.equal(removeSpecks(t, 100), 16);
  assert.equal(solidAt(t, 21, 11), false);
  fillSegment(t, 10, 40, 60, 40, 6);
  assert.equal(solidAt(t, 30, 40), true);
  const before = countSolid(t);
  fillSegment(t, 10, 90, 60, 90, 6);
  assert.equal(countSolid(t), before);
});

test('smoothing fills pinholes without touching bedrock', () => {
  const t = flat();
  t.cells[90 * t.w + 100] = AIR;
  t.cells[100 * t.w + 50] = ROCK;
  smooth(t, 1, 1);
  assert.equal(t.cells[90 * t.w + 100], DIRT);
  assert.equal(t.cells[100 * t.w + 50], ROCK);
});

test('every recipe is deterministic, different per seed and has standable ground', () => {
  for (const recipe of RECIPE_IDS) {
    const a = generateTerrain({ recipe, seed: 4 });
    const b = generateTerrain({ recipe, seed: 4 });
    assert.deepEqual(a.terrain.cells, b.terrain.cells, `${recipe} must repeat for the same seed`);
    assert.ok(countSolid(a.terrain) > a.terrain.w * 100, `${recipe} has land`);
    const spots = findStandable(a.terrain, { waterY: a.waterY });
    assert.ok(spots.length > 60, `${recipe} has places to stand`);
    for (const s of spots.slice(0, 40)) {
      assert.equal(overlaps(a.terrain, s.x, s.y, 9), false, `${recipe}: spot ${s.x},${s.y} is free`);
      assert.equal(overlaps(a.terrain, s.x, s.y + 2, 9), true, `${recipe}: spot ${s.x},${s.y} is on the ground`);
      assert.ok(s.y < a.waterY - 14);
    }
  }
  const x = generateTerrain({ recipe: 'archipelago', seed: 1 });
  const y = generateTerrain({ recipe: 'archipelago', seed: 2 });
  assert.notDeepEqual(x.terrain.cells, y.terrain.cells);
});

test('unknown recipes fail loudly', () => {
  assert.throws(() => generateTerrain({ recipe: 'nope' }), /Unknown battlefield recipe/);
});
