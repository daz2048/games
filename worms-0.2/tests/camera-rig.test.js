import assert from 'node:assert/strict';
import test from 'node:test';
import { FOV, TAN_HALF_FOV, createRig } from '../render/camera-rig.js';

const rig = (options = {}) => createRig({ width: 2000, waterY: 760, aspect: 16 / 9, ...options });

test('the camera never shows past the edges of the world and eases towards its target', () => {
  const r = rig();
  r.look(10, -300, 360, true);
  const halfWidth = (r.state.height * (16 / 9)) / 2;
  assert.ok(r.state.x >= halfWidth - 1e-9, 'left edge clamped');
  r.look(1990, -300, 360, true);
  assert.ok(r.state.x <= 2000 - halfWidth + 1e-9, 'right edge clamped');
  r.look(1000, -300, 360, true);
  r.look(1400, -300, 360);
  const before = r.state.x;
  r.update(1 / 60);
  assert.ok(r.state.x > before && r.state.x < 1400, 'moves part of the way');
  for (let i = 0; i < 600; i++) r.update(1 / 60);
  assert.ok(Math.abs(r.state.x - 1400) < 1, 'arrives');
});

test('zoom is limited both ways and a very wide view is centred on the world', () => {
  const r = rig();
  r.look(1000, -300, 10, true);
  assert.ok(r.state.height >= 170);
  r.look(1000, -300, 99999, true);
  assert.ok(r.state.height <= (2000 / (16 / 9)) * 1.05);
  assert.ok(Math.abs(r.state.x - 1000) < 1e-6);
});

test('holding keeps a manual camera in place, then following resumes', () => {
  const r = rig();
  r.look(900, -300, 360, true);
  r.pan(100, 0);
  assert.equal(r.holding, true);
  for (let i = 0; i < 100; i++) r.update(1 / 60);
  assert.equal(r.holding, false);
});

test('shake decays, is silenced by reduced motion and sway stops when asked', () => {
  const r = rig();
  r.kick(1);
  r.update(1 / 60);
  const shake = r.shakeOffset(false);
  assert.ok(Math.abs(shake.x) + Math.abs(shake.y) > 0);
  assert.deepEqual(r.shakeOffset(true), { x: 0, y: 0 });
  for (let i = 0; i < 120; i++) r.update(1 / 60);
  assert.equal(r.shakeOffset(false).x, 0);
  for (let i = 0; i < 600; i++) r.update(1 / 60, { reduced: true });
  assert.ok(Math.abs(r.state.yaw) < 1e-3);
});

test('the distance matches the visible height for the field of view', () => {
  const r = rig();
  r.look(1000, -300, 400, true);
  assert.ok(Math.abs(r.distance() - 400 / (2 * TAN_HALF_FOV)) < 1e-9);
  assert.ok(FOV > 20 && FOV < 50);
});
