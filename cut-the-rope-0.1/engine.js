/* Cut the Rope rules: a deterministic fixed-step simulation with no DOM access.
 * The game, both renderers, the level builder and the tests all use this file. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RopeEngine = api;
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  const WIDTH = 960;
  const HEIGHT = 540;
  const FPS = 60;
  const SUBSTEPS = 2;
  const DT = 1 / (FPS * SUBSTEPS);
  const GRAVITY = 1300;
  const RADIUS = { candy: 18, star: 17, mouth: 24, bubble: 30, log: 30, thorn: 9, mushroom: 11, switch: 24, bellows: 30 };
  const MAX_STEP = 1500 * DT; // keeps fast candy from tunnelling through thorns
  const BUBBLE_SPEED = 105;
  const PUFF = { speed: 440, reach: 230, width: 40, spread: 0.25, rest: 20 };
  const PIN_SPEED = 330;
  const REEL_SPEED = 170;
  const SWITCH_REST = 24;
  const BOUNCE = { keep: 0.93, least: 330 };
  const LOG_SPEED = 300;
  const BOUNDS = { left: -30, right: WIDTH + 30, top: -60, bottom: HEIGHT + 40 };

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const rad = degrees => degrees * Math.PI / 180;

  function closestOnSegment(x, y, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = dx * dx + dy * dy;
    const t = length ? clamp(((x - x1) * dx + (y - y1) * dy) / length, 0, 1) : 0;
    return { x: x1 + dx * t, y: y1 + dy * t };
  }

  function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
    const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    const d1 = side(cx, cy, dx, dy, ax, ay);
    const d2 = side(cx, cy, dx, dy, bx, by);
    const d3 = side(ax, ay, bx, by, cx, cy);
    const d4 = side(ax, ay, bx, by, dx, dy);
    return d1 * d2 <= 0 && d3 * d4 <= 0 && !(d1 === 0 && d2 === 0);
  }

  function railPoint(rail, t) {
    return { x: rail[0] + (rail[2] - rail[0]) * t, y: rail[1] + (rail[3] - rail[1]) * t };
  }

  function createRope(def, candy) {
    const rope = { attached: true, waiting: false, since: 0, spider: null, pin: null, winch: null, grab: 0 };
    if (def.rail) {
      const t = def.t || 0;
      rope.pin = { rail: def.rail, t, target: t };
      Object.assign(rope, railPoint(def.rail, t));
    } else {
      rope.x = def.x;
      rope.y = def.y;
    }
    rope.length = def.length || Math.hypot(candy.x - rope.x, candy.y - rope.y);
    if (def.winch) rope.winch = { min: def.winch[0], max: def.winch[1], target: rope.length };
    if (def.spider) rope.spider = { delay: def.spider.delay || 0, speed: def.spider.speed, along: 0, gone: false };
    return rope;
  }

  function thornShape(thorn, time) {
    let x = thorn.x;
    let y = thorn.y;
    if (thorn.move) {
      const [dx, dy, period, phase = 0] = thorn.move;
      const swing = 0.5 - 0.5 * Math.cos(2 * Math.PI * (time / period + phase));
      x += dx * swing;
      y += dy * swing;
    }
    const angle = rad((thorn.angle || 0) + (thorn.spin || 0) * time);
    const hx = Math.cos(angle) * thorn.length / 2;
    const hy = Math.sin(angle) * thorn.length / 2;
    return { x, y, angle, x1: x - hx, y1: y - hy, x2: x + hx, y2: y + hy };
  }

  function barShape(bar) {
    const angle = rad(bar.angle || 0);
    const hx = Math.cos(angle) * bar.length / 2;
    const hy = Math.sin(angle) * bar.length / 2;
    return { x: bar.x, y: bar.y, angle, x1: bar.x - hx, y1: bar.y - hy, x2: bar.x + hx, y2: bar.y + hy };
  }

  function createWorld(def) {
    const candy = { x: def.candy[0], y: def.candy[1], px: def.candy[0], py: def.candy[1] };
    const ropes = (def.ropes || []).map(rope => createRope(rope, candy));
    (def.autos || []).forEach(auto => ropes.push({
      x: auto.x, y: auto.y, length: 0, grab: auto.r, attached: false, waiting: true, since: 0,
      pin: null, winch: null,
      spider: auto.spider ? { delay: auto.spider.delay || 0, speed: auto.spider.speed, along: 0, gone: false } : null,
    }));
    const point = ([x, y]) => ({ x, y });
    return {
      frame: 0,
      state: 'playing',
      reason: null,
      candy,
      gravity: 1,
      bubble: null,
      goal: def.goal ? point(def.goal) : null,
      ropes,
      stars: (def.stars || []).map(star => ({ ...point(star), taken: false })),
      bubbles: (def.bubbles || []).map(bubble => ({ ...point(bubble), used: false })),
      bellows: (def.bellows || []).map(([x, y, angle]) => ({ x, y, angle, ready: 0, puffed: -999 })),
      thorns: (def.thorns || []).map(thorn => ({ ...thorn, shape: thornShape(thorn, 0) })),
      mushrooms: (def.mushrooms || []).map(barShape),
      logs: (def.logs || []).map(([x1, y1, x2, y2, angle]) => ({ x1, y1, x2, y2, angle, ready: 0 })),
      switches: (def.switches || []).map(([x, y]) => ({ x, y, ready: 0 })),
      events: [],
    };
  }

  const emit = (world, type, detail) => world.events.push({ type, ...detail });

  function velocity(candy) {
    return { x: (candy.x - candy.px) / DT, y: (candy.y - candy.py) / DT };
  }

  function setVelocity(candy, x, y) {
    candy.px = candy.x - x * DT;
    candy.py = candy.y - y * DT;
  }

  function lose(world, reason) {
    world.state = 'lost';
    world.reason = reason;
    emit(world, 'lose', { reason });
  }

  function cut(world, index, at) {
    const rope = world.ropes[index];
    if (!rope || !rope.attached) return false;
    // Taken now, because a hollow log moves the candy before anyone reads the event.
    const shape = ropeShape(world, index, 18);
    rope.attached = false;
    emit(world, 'cut', { rope: index, x: at ? at.x : null, y: at ? at.y : null, shape });
    if (rope.spider && !rope.spider.gone) {
      rope.spider.gone = true;
      const [x, y] = shape[Math.round(clamp(rope.spider.along / rope.length, 0, 1) * (shape.length - 1))];
      emit(world, 'spider-fall', { rope: index, x, y });
    }
    return true;
  }

  function puff(world, index) {
    const bellows = world.bellows[index];
    if (!bellows || world.frame < bellows.ready) return false;
    bellows.ready = world.frame + PUFF.rest;
    bellows.puffed = world.frame;
    const dx = Math.cos(rad(bellows.angle));
    const dy = Math.sin(rad(bellows.angle));
    const rx = world.candy.x - bellows.x;
    const ry = world.candy.y - bellows.y;
    const along = rx * dx + ry * dy;
    const aside = Math.abs(rx * dy - ry * dx);
    let hit = false;
    if (along > 0 && along < PUFF.reach && aside < PUFF.width + along * PUFF.spread) {
      const speed = PUFF.speed * (1 - along / (PUFF.reach * 1.4));
      const v = velocity(world.candy);
      // A puff replaces most of the speed it opposes, so it always turns the candy.
      const against = Math.min(0, v.x * dx + v.y * dy) * 0.6;
      setVelocity(world.candy, v.x + dx * (speed - against), v.y + dy * (speed - against));
      hit = true;
    }
    emit(world, 'puff', { bellows: index, hit });
    return true;
  }

  // Actions are [type, index, value]: the same form players, hints and level solutions use.
  function act(world, [type, index = 0, value = 0]) {
    if (world.state !== 'playing') return false;
    if (type === 'cut') return cut(world, index);
    if (type === 'puff') return puff(world, index);
    if (type === 'pop') {
      if (world.bubble === null) return false;
      emit(world, 'pop', { bubble: world.bubble });
      world.bubble = null;
      return true;
    }
    if (type === 'gravity') {
      const button = world.switches[index];
      if (!button || world.frame < button.ready) return false;
      button.ready = world.frame + SWITCH_REST;
      world.gravity *= -1;
      emit(world, 'gravity', { gravity: world.gravity });
      return true;
    }
    const rope = world.ropes[index];
    if (!rope || !rope.attached) return false;
    if (type === 'pin' && rope.pin) {
      rope.pin.target = clamp(value, 0, 1);
      return true;
    }
    if (type === 'reel' && rope.winch) {
      rope.winch.target = clamp(value, rope.winch.min, rope.winch.max);
      return true;
    }
    return false;
  }

  function moveMachines(world) {
    for (const rope of world.ropes) {
      if (rope.pin && rope.pin.t !== rope.pin.target) {
        const [x1, y1, x2, y2] = rope.pin.rail;
        const step = PIN_SPEED / FPS / Math.hypot(x2 - x1, y2 - y1);
        rope.pin.t += clamp(rope.pin.target - rope.pin.t, -step, step);
        Object.assign(rope, railPoint(rope.pin.rail, rope.pin.t));
      }
      if (rope.winch && rope.length !== rope.winch.target) {
        const step = REEL_SPEED / FPS;
        rope.length += clamp(rope.winch.target - rope.length, -step, step);
      }
    }
  }

  function integrate(world) {
    const candy = world.candy;
    const drag = 1 - 0.1 * DT;
    let vx = candy.x - candy.px;
    let vy = candy.y - candy.py;
    if (world.bubble !== null) {
      vx *= 1 - 1.8 * DT;
      vy += (-world.gravity * BUBBLE_SPEED * DT - vy) * 3.5 * DT;
    } else {
      vx *= drag;
      vy = vy * drag + world.gravity * GRAVITY * DT * DT;
    }
    const step = Math.hypot(vx, vy);
    if (step > MAX_STEP) {
      vx *= MAX_STEP / step;
      vy *= MAX_STEP / step;
    }
    candy.px = candy.x;
    candy.py = candy.y;
    candy.x += vx;
    candy.y += vy;
  }

  function constrain(world) {
    const candy = world.candy;
    for (let pass = 0; pass < 12; pass += 1) {
      let moved = false;
      for (const rope of world.ropes) {
        if (!rope.attached) continue;
        const dx = candy.x - rope.x;
        const dy = candy.y - rope.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= rope.length + 0.01) continue;
        candy.x = rope.x + dx * rope.length / distance;
        candy.y = rope.y + dy * rope.length / distance;
        moved = true;
      }
      if (!moved) break;
    }
  }

  function bounce(world, mushroom, index) {
    const candy = world.candy;
    const near = closestOnSegment(candy.x, candy.y, mushroom.x1, mushroom.y1, mushroom.x2, mushroom.y2);
    let nx = candy.x - near.x;
    let ny = candy.y - near.y;
    let distance = Math.hypot(nx, ny);
    const reach = RADIUS.candy + RADIUS.mushroom;
    if (distance >= reach) return;
    if (distance < 0.001) {
      nx = Math.sin(mushroom.angle);
      ny = -Math.cos(mushroom.angle);
      distance = 1;
    }
    nx /= distance;
    ny /= distance;
    const v = velocity(candy);
    candy.x = near.x + nx * reach;
    candy.y = near.y + ny * reach;
    const into = v.x * nx + v.y * ny;
    if (into >= 0) {
      setVelocity(candy, v.x, v.y);
      return;
    }
    const out = Math.max(-into * BOUNCE.keep, BOUNCE.least);
    setVelocity(candy, v.x + (out - into) * nx, v.y + (out - into) * ny);
    emit(world, 'bounce', { mushroom: index });
  }

  function teleport(world, log, index) {
    const candy = world.candy;
    const v = velocity(candy);
    const speed = Math.max(Math.hypot(v.x, v.y), LOG_SPEED);
    const dx = Math.cos(rad(log.angle));
    const dy = Math.sin(rad(log.angle));
    world.ropes.forEach((rope, i) => { if (rope.attached) cut(world, i); });
    candy.x = log.x2 + dx * (RADIUS.candy + 8);
    candy.y = log.y2 + dy * (RADIUS.candy + 8);
    setVelocity(candy, dx * speed, dy * speed);
    log.ready = world.frame + 30;
    emit(world, 'teleport', { log: index });
  }

  function touch(world) {
    const candy = world.candy;
    const distance = (x, y) => Math.hypot(candy.x - x, candy.y - y);
    for (const thorn of world.thorns) {
      const { x1, y1, x2, y2 } = thorn.shape;
      const near = closestOnSegment(candy.x, candy.y, x1, y1, x2, y2);
      if (distance(near.x, near.y) < RADIUS.candy * 0.75 + RADIUS.thorn) {
        lose(world, 'thorn');
        return;
      }
    }
    world.stars.forEach((star, i) => {
      if (!star.taken && distance(star.x, star.y) < RADIUS.candy + RADIUS.star) {
        star.taken = true;
        emit(world, 'star', { star: i });
      }
    });
    world.ropes.forEach((rope, i) => {
      if (!rope.waiting || distance(rope.x, rope.y) > rope.grab) return;
      rope.waiting = false;
      rope.attached = true;
      rope.length = Math.max(distance(rope.x, rope.y), 30);
      rope.since = world.frame;
      emit(world, 'attach', { rope: i });
    });
    if (world.bubble === null) {
      const i = world.bubbles.findIndex(bubble => !bubble.used && distance(bubble.x, bubble.y) < RADIUS.bubble);
      if (i >= 0) {
        world.bubbles[i].used = true;
        world.bubble = i;
        const v = velocity(candy);
        setVelocity(candy, v.x * 0.45, v.y * 0.2);
        emit(world, 'bubble', { bubble: i });
      }
    }
    world.logs.forEach((log, i) => {
      if (world.frame >= log.ready && distance(log.x1, log.y1) < RADIUS.log) teleport(world, log, i);
    });
    world.mushrooms.forEach((mushroom, i) => bounce(world, mushroom, i));
    if (world.goal && distance(world.goal.x, world.goal.y) < RADIUS.candy + RADIUS.mouth) {
      world.state = 'won';
      emit(world, 'win', {});
      return;
    }
    if (candy.x < BOUNDS.left || candy.x > BOUNDS.right || candy.y < BOUNDS.top || candy.y > BOUNDS.bottom) lose(world, 'gone');
  }

  function crawl(world) {
    world.ropes.forEach((rope, i) => {
      const spider = rope.spider;
      if (!spider || spider.gone || !rope.attached || world.state !== 'playing') return;
      const time = (world.frame - rope.since) / FPS;
      if (time < spider.delay) return;
      if (spider.along === 0) emit(world, 'spider', { rope: i });
      spider.along += spider.speed / FPS;
      if (spider.along >= rope.length - 14) lose(world, 'spider');
    });
  }

  function step(world) {
    if (world.state === 'playing') {
      moveMachines(world);
      world.frame += 1;
      const time = world.frame / FPS;
      for (const thorn of world.thorns) {
        if (thorn.move || thorn.spin) thorn.shape = thornShape(thorn, time);
      }
      for (let i = 0; i < SUBSTEPS && world.state === 'playing'; i += 1) {
        integrate(world);
        constrain(world);
        touch(world);
      }
      crawl(world);
    }
    return world.events.splice(0);
  }

  // The drawn rope: straight when taut, sagging along gravity when slack.
  function ropeShape(world, index, segments = 16) {
    const rope = world.ropes[index];
    const { candy } = world;
    const distance = Math.hypot(candy.x - rope.x, candy.y - rope.y);
    const spare = Math.max(0, rope.length - distance);
    const sag = Math.max(Math.sqrt(3 * distance * spare / 8), spare * 0.45) * world.gravity;
    return Array.from({ length: segments + 1 }, (_, i) => {
      const t = i / segments;
      return [rope.x + (candy.x - rope.x) * t, rope.y + (candy.y - rope.y) * t + sag * 4 * t * (1 - t)];
    });
  }

  // Where a swipe from (x1, y1) to (x2, y2) crosses an attached rope, or null.
  function crossing(world, index, x1, y1, x2, y2) {
    if (!world.ropes[index] || !world.ropes[index].attached) return null;
    const points = ropeShape(world, index, 24);
    for (let i = 1; i < points.length; i += 1) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      if (segmentsCross(x1, y1, x2, y2, ax, ay, bx, by)) return { x: (ax + bx) / 2, y: (ay + by) / 2 };
    }
    return null;
  }

  // Cuts every rope crossed by the swipe and returns their numbers.
  function cutAlong(world, x1, y1, x2, y2) {
    const hit = [];
    if (world.state !== 'playing') return hit;
    world.ropes.forEach((rope, index) => {
      const at = crossing(world, index, x1, y1, x2, y2);
      if (!at) return;
      cut(world, index, at);
      hit.push(index);
    });
    return hit;
  }

  /* Plays a level with a timed plan of [frame, type, index, value] actions. */
  function simulate(def, plan = [], { frames = FPS * 20, path = false } = {}) {
    const world = createWorld(def);
    const actions = [...plan].sort((a, b) => a[0] - b[0]);
    const trail = path ? [[world.candy.x, world.candy.y]] : null;
    let next = 0;
    let failed = 0;
    while (world.frame < frames && world.state === 'playing') {
      while (next < actions.length && actions[next][0] <= world.frame) {
        if (!act(world, actions[next].slice(1))) failed += 1;
        next += 1;
      }
      step(world);
      if (path) trail.push([world.candy.x, world.candy.y]);
    }
    return {
      state: world.state,
      reason: world.reason,
      frame: world.frame,
      stars: world.stars.filter(star => star.taken).length,
      used: next - failed,
      failed,
      path: trail,
      world,
    };
  }

  return {
    WIDTH, HEIGHT, FPS, RADIUS, PUFF, BOUNDS,
    createWorld, step, act, simulate, ropeShape, crossing, cutAlong, railPoint, thornShape, barShape, velocity, closestOnSegment,
  };
});
