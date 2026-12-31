#!/usr/bin/env node
'use strict';

/* Turns the hand-made level designs in cut_the_rope_levels/ into cut-the-rope-0.1/levels.js.
 * A design is a layout plus the moves that solve it. The builder plays those moves on the real
 * engine, puts the bison and the stars on the route and checks that the level is fair. */

const fs = require('node:fs');
const path = require('node:path');
const engine = require('../cut-the-rope-0.1/engine.js');

const ROOT = path.resolve(__dirname, '..');
const SOURCES = path.join(__dirname, 'cut_the_rope_levels');
const OUTPUT = path.join(ROOT, 'cut-the-rope-0.1/levels.js');
const WORLD_IDS = ['clearing', 'forest', 'marsh', 'night', 'winter', 'grove'];
const LEVELS_PER_WORLD = 25;
const TOLERANCE = 12; // frames: every timed move has a window at least 0.2 s wide
const STAR_TOLERANCE = 9; // frames: and collecting all three stars at least 0.15 s
const SEARCH_FRAMES = 420;
const { FPS } = engine;

const round = value => Math.round(value * 10) / 10;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function layout(design) {
  const { plan, goal, stars, ...rest } = design;
  return rest;
}

const play = (def, plan, options) => engine.simulate(def, plan, options);
const wins = (def, plan) => play(def, plan, { frames: FPS * 16 }).state === 'won';
const perfect = (def, plan) => {
  const run = play(def, plan, { frames: FPS * 16 });
  return run.state === 'won' && run.stars === 3;
};

// Widest run of start frames around `plan[index]` that still succeeds.
function window(def, plan, index, succeeds = wins) {
  const at = plan[index][0];
  const shifted = offset => plan.map((action, i) => (i === index ? [at + offset, ...action.slice(1)] : action));
  let low = 0;
  let high = 0;
  while (low > -TOLERANCE * 2 && at + low > 0 && succeeds(def, shifted(low - 1))) low -= 1;
  while (high < TOLERANCE * 2 && succeeds(def, shifted(high + 1))) high += 1;
  // A move on the very first frame has nothing earlier, so it must work when made late.
  return { low, high, width: high - low + 1 };
}

// Whether a level can be finished by cutting a single rope at some moment, without its new mechanic.
function cutOnly(def) {
  return (def.ropes || []).some((rope, i) => {
    for (let frame = 1; frame < 400; frame += 4) {
      if (wins(def, [[frame, 'cut', i]])) return true;
    }
    return false;
  });
}

/* Finds frames for moves written as '?', choosing the middle of the widest winning window. */
function search(def, plan) {
  const unknown = plan.map((action, i) => (action[0] === '?' ? i : -1)).filter(i => i >= 0);
  const filled = frames => plan.map((action, i) => (action[0] === '?' ? [frames[unknown.indexOf(i)], ...action.slice(1)] : action));
  const winners = [];
  const coarse = unknown.length === 1 ? 2 : unknown.length === 2 ? 6 : 12;
  const visit = (chosen, from) => {
    if (chosen.length === unknown.length) {
      if (wins(def, filled(chosen))) winners.push(chosen);
      return;
    }
    for (let frame = from; frame <= SEARCH_FRAMES; frame += coarse) visit([...chosen, frame], frame);
  };
  visit([], 0);
  let best = null;
  for (const frames of winners) {
    const solved = filled(frames);
    const slack = Math.min(...unknown.map(i => window(def, solved, i).width));
    const score = slack * 1000 - frames.reduce((sum, frame) => sum + frame, 0);
    if (!best || score > best.score) best = { score, plan: solved };
    if (slack >= TOLERANCE * 3) break;
  }
  if (!best) throw new Error('no timing solves this level');
  // Nudge every searched move to the middle of its window.
  for (const i of unknown) {
    const { low, high } = window(def, best.plan, i);
    const centred = best.plan.map((action, k) => (k === i ? [action[0] + Math.round((low + high) / 2), ...action.slice(1)] : action));
    if (wins(def, centred)) best.plan = centred;
  }
  return best.plan;
}

function placeGoal(design, def, plan) {
  if (Array.isArray(design.goal)) return design.goal;
  const { path: trail } = play(def, plan, { frames: FPS * 16, path: true });
  const goal = design.goal || {};
  if (goal.at !== undefined) {
    if (!trail[goal.at]) throw new Error(`the candy is gone before frame ${goal.at}`);
    return trail[goal.at].map(round);
  }
  const height = goal.y || 440;
  const after = goal.after !== undefined ? goal.after : (plan.length ? plan[plan.length - 1][0] : 0) + 6;
  for (let i = Math.max(1, after); i < trail.length; i += 1) {
    const [before, now] = [trail[i - 1], trail[i]];
    if ((before[1] - height) * (now[1] - height) <= 0 && before[1] !== now[1]
      && now[0] > 55 && now[0] < 905) return [round(now[0]), height];
  }
  throw new Error(`the candy never crosses height ${height} after frame ${after}`);
}

function thornGap(def, point) {
  const world = engine.createWorld(def);
  return Math.min(1e9, ...world.thorns.map(({ shape }) => {
    const near = engine.closestOnSegment(point[0], point[1], shape.x1, shape.y1, shape.x2, shape.y2);
    return dist(point, [near.x, near.y]);
  }));
}

// Three well spread points on the winning route.
function placeStars(design, def, plan, goal) {
  const run = play({ ...def, goal }, plan, { path: true });
  const trail = run.path;
  const lengths = [0];
  for (let i = 1; i < trail.length; i += 1) {
    const step = dist(trail[i - 1], trail[i]);
    lengths.push(lengths[i - 1] + (step > 60 ? 0 : step)); // a teleport jump is not route
  }
  const total = lengths[lengths.length - 1];
  const start = def.candy;
  // Stars must be earned, so none may sit where the candy goes by itself.
  const idle = play(def, [], { frames: FPS * 8, path: true }).path;
  const usable = point => point[0] >= 28 && point[0] <= 932 && point[1] >= 28 && point[1] <= 512
    && dist(point, start) >= 48 && dist(point, goal) >= 62 && thornGap(def, point) >= 30
    && (def.logs || []).every(([x1, y1, x2, y2]) => dist(point, [x1, y1]) >= 34 && dist(point, [x2, y2]) >= 42)
    && idle.every(other => dist(point, other) > 37);
  const chosen = [];
  const wanted = design.stars || [0.2, 0.52, 0.82];
  wanted.forEach(want => {
    if (Array.isArray(want)) {
      chosen.push(want);
      return;
    }
    let best = null;
    for (const spacing of [62, 48, 40]) {
      trail.forEach((point, i) => {
        const gap = Math.abs(lengths[i] - want * total);
        if ((best && gap >= best.gap) || !usable(point) || chosen.some(other => dist(other, point) < spacing)) return;
        best = { gap, point };
      });
      if (best) break;
    }
    if (!best) throw new Error(`no room for a star at ${want} of the route`);
    chosen.push(best.point.map(round));
  });
  return chosen;
}

const RELATIVE = ['bubbles', 'bellows', 'thorns', 'autos', 'mushrooms', 'logs'];

/* Items written as { on: frame, dx, dy } are placed relative to where the candy is at that frame,
 * in order of frame, so each one builds on the route made by the earlier ones. */
function place(design, plan) {
  const def = layout(design);
  const later = [];
  for (const kind of RELATIVE) {
    if (!def[kind]) continue;
    def[kind] = def[kind].map((item, i) => {
      if (item.on === undefined) return item;
      later.push({ kind, i, item });
      return null;
    });
  }
  const current = () => {
    const copy = { ...def };
    for (const kind of RELATIVE) if (copy[kind]) copy[kind] = copy[kind].filter(Boolean);
    return copy;
  };
  for (const { kind, i, item } of later.sort((a, b) => a.item.on - b.item.on)) {
    const { path: trail } = play(current(), plan, { frames: item.on, path: true });
    if (trail.length <= item.on) throw new Error(`the candy is gone before frame ${item.on} (${kind})`);
    const { on, dx = 0, dy = 0, back = 90, ...rest } = item;
    const x = round(trail[on][0] + dx);
    const y = round(trail[on][1] + dy);
    if (kind === 'bubbles') def[kind][i] = [x, y];
    else if (kind === 'bellows') {
      const angle = rest.angle || 0;
      def[kind][i] = [round(x - Math.cos(angle * Math.PI / 180) * back), round(y - Math.sin(angle * Math.PI / 180) * back), angle];
    } else if (kind === 'logs') def[kind][i] = [x, y, ...rest.exit, rest.angle];
    else def[kind][i] = { x, y, ...rest };
  }
  return def;
}

function build(design) {
  let plan = design.plan;
  if (plan.some(action => action[0] === '?')) {
    if (!Array.isArray(design.goal)) throw new Error('searched moves need a fixed goal');
    plan = search({ ...layout(design), goal: design.goal }, plan);
  }
  const def = place(design, plan);
  const goal = placeGoal(design, def, plan);
  const stars = placeStars(design, def, plan, goal);
  return { ...def, goal, stars, solution: plan };
}

// Problems that make a built level unfair or broken. An empty list means it is good.
function check(level) {
  const problems = [];
  const { solution, ...def } = level;
  const run = play(def, solution);
  if (run.state !== 'won') problems.push(`solution ends ${run.state} (${run.reason || 'time'}) at frame ${run.frame}`);
  else if (run.stars !== 3) problems.push(`solution collects ${run.stars} stars`);
  if (run.used < solution.length) problems.push(`only ${run.used} of ${solution.length} moves are used`);
  const idle = play(def, [], { frames: FPS * 30 });
  if (idle.state === 'won') problems.push('wins without any move');
  if (idle.stars) problems.push('a star is collected without any move');
  if ((level.autos || []).some(auto => dist(level.candy, [auto.x, auto.y]) < auto.r + 8)) problems.push('a ring grabs the candy at the start');
  const [gx, gy] = level.goal;
  if (gx < 55 || gx > 905 || gy < 80 || gy > 466) problems.push(`bison out of place at ${gx},${gy}`);
  if (run.state === 'won') {
    const { path: trail } = play(def, solution, { path: true });
    const hidden = trail.find(([x, y]) => x < 14 || x > 946 || y < 14 || y > 530);
    if (hidden) problems.push(`the candy leaves the screen at ${hidden.map(Math.round)}`);
  }
  // Things to press or drag need room of their own.
  const controls = [
    ...(level.bellows || []).map(([x, y]) => [x, y]),
    ...(level.switches || []),
    ...(level.ropes || []).filter(rope => rope.winch).map(rope => [rope.x, rope.y]),
    ...(level.ropes || []).filter(rope => rope.rail).flatMap(rope => [0, 0.5, 1].map(t => Object.values(engine.railPoint(rope.rail, t)))),
  ];
  const owners = [
    ...(level.bellows || []).map((item, i) => `bellows${i}`),
    ...(level.switches || []).map((item, i) => `switch${i}`),
    ...(level.ropes || []).filter(rope => rope.winch).map((item, i) => `winch${i}`),
    ...(level.ropes || []).filter(rope => rope.rail).flatMap((item, i) => [`rail${i}`, `rail${i}`, `rail${i}`]),
  ];
  controls.forEach((a, i) => controls.forEach((b, k) => {
    if (k > i && owners[i] !== owners[k] && dist(a, b) < 68) problems.push(`${owners[i]} and ${owners[k]} are too close`);
  }));
  for (const [x, y] of level.bellows || []) {
    if ((level.ropes || []).some(rope => !rope.rail && dist([x, y], [rope.x, rope.y]) < 44)) problems.push('bellows cover a rope anchor');
    if (dist([x, y], level.candy) < 48) problems.push('bellows cover the candy');
  }
  if (thornGap(def, level.goal) < 44) problems.push('thorns cover the bison');
  // Keep the bison's body and stump clear.
  const body = [level.goal[0], level.goal[1] + 24];
  const covers = (bar, gap) => {
    const near = engine.closestOnSegment(body[0], body[1], bar.x1, bar.y1, bar.x2, bar.y2);
    return dist(body, [near.x, near.y]) < gap;
  };
  if ((level.mushrooms || []).some(bar => covers(engine.barShape(bar), 74))) problems.push('a mushroom covers the bison');
  const pegs = (level.ropes || []).flatMap(rope => (rope.rail ? [0, 0.5, 1].map(t => engine.railPoint(rope.rail, t)) : [rope]));
  if (pegs.some(({ x, y }) => dist(body, [x, y]) < 66)) problems.push('the bison hides a rope peg');
  // A low stump stands on a post that reaches the ground.
  const post = [];
  for (let y = gy + 64; gy >= 300 && y <= 520; y += 14) post.push([gx, y]);
  const crosses = bar => post.some(([x, y]) => {
    const near = engine.closestOnSegment(x, y, bar.x1, bar.y1, bar.x2, bar.y2);
    return dist([x, y], [near.x, near.y]) < 34;
  });
  if ((level.mushrooms || []).some(bar => crosses(engine.barShape(bar)))) problems.push('a mushroom hides behind the post');
  if ((level.thorns || []).some(thorn => crosses(engine.thornShape(thorn, 0)))) problems.push('thorns hide behind the post');
  if (level.stars.some(star => (level.logs || []).some(([x1, y1, x2, y2]) => dist(star, [x1, y1]) < 34 || dist(star, [x2, y2]) < 42))) problems.push('a star hides on a log');
  if ((level.thorns || []).some(thorn => covers(engine.thornShape(thorn, 0), 58))) problems.push('thorns cover the stump');
  if ((level.bellows || []).some(([x, y]) => dist(body, [x, y]) < 80)) problems.push('bellows cover the bison');
  if ((level.logs || []).some(([x1, y1, x2, y2]) => dist(body, [x1, y1]) < 80 || dist(body, [x2, y2]) < 80)) problems.push('a log covers the bison');
  if ((level.switches || []).some(([x, y]) => dist(body, [x, y]) < 80)) problems.push('a crystal covers the bison');
  if (dist(level.goal, level.candy) < 70) problems.push('candy starts at the bison');
  const world = engine.createWorld(def);
  engine.step(world);
  if (world.stars.some(star => star.taken)) problems.push('a star is collected at the start');
  level.stars.forEach((star, i) => {
    if (level.stars.slice(i + 1).some(other => dist(star, other) < 36)) problems.push('stars overlap');
    if (dist(star, level.goal) < 45) problems.push('a star hides behind the bison');
  });
  if (level.bellows && level.bellows.some(([x, y]) => x < 30 || x > 930 || y < 30 || y > 510)) problems.push('bellows off screen');
  for (const key of ['bubbles', 'autos']) {
    const items = (level[key] || []).map(item => (Array.isArray(item) ? item : [item.x, item.y]));
    if (items.some(([x, y]) => x < 30 || x > 930 || y < 30 || y > 510)) problems.push(`${key} off screen`);
  }
  if ((level.mushrooms || []).some(({ x, y }) => x < 40 || x > 920 || y < 60 || y > 520)) problems.push('mushroom off screen');
  if ((level.logs || []).some(([x1, y1, x2, y2]) => [x1, x2].some(x => x < 36 || x > 924) || [y1, y2].some(y => y < 36 || y > 504))) problems.push('log off screen');
  (level.ropes || []).forEach(rope => {
    const [x, y] = rope.rail ? rope.rail : [rope.x, rope.y];
    if (x < 14 || x > 946 || y < 14 || y > 520) problems.push('rope anchor off screen');
  });
  (level.thorns || []).forEach(thorn => {
    const { x1, y1, x2, y2 } = engine.thornShape(thorn, 0);
    const near = engine.closestOnSegment(level.candy[0], level.candy[1], x1, y1, x2, y2);
    if (dist(level.candy, [near.x, near.y]) < 40) problems.push('thorns touch the candy at the start');
    const anchored = world.ropes.some(rope => {
      if (!rope.attached) return false;
      const at = engine.closestOnSegment(rope.x, rope.y, x1, y1, x2, y2);
      return dist([rope.x, rope.y], [at.x, at.y]) < 20;
    });
    if (anchored) problems.push('thorns cover a rope anchor');
  });
  if (!level.easy) {
    const hasty = play(def, (level.ropes || []).map((rope, i) => [1, 'cut', i]));
    if (hasty.state === 'won' && hasty.stars === 3) problems.push('cutting everything at once is enough');
  }
  if (run.state === 'won') {
    solution.forEach((action, i) => {
      const without = play(def, solution.filter((_, k) => k !== i));
      if (without.state === 'won' && without.stars === 3) problems.push(`move ${i + 1} (${action.slice(1).join(' ')}) is not needed`);
      const { width } = window(def, solution, i);
      if (width < TOLERANCE) problems.push(`move ${i + 1} (${action.slice(1).join(' ')} at ${action[0]}) has only ${width} frames of slack`);
      const starred = window(def, solution, i, perfect).width;
      if (starred < STAR_TOLERANCE) problems.push(`move ${i + 1} (${action.slice(1).join(' ')}) keeps three stars for only ${starred} frames`);
    });
    if (level.tip && solution.some(action => action[1] !== 'cut') && cutOnly(def)) problems.push('the lesson can be skipped by just cutting');
  }
  return problems;
}

function sources() {
  return WORLD_IDS.map((id, i) => {
    const file = path.join(SOURCES, `world${i + 1}.js`);
    return { id, number: i + 1, designs: fs.existsSync(file) ? require(file) : [] };
  });
}

function fingerprint(level) {
  const { solution, stars, tip, goal, ...rest } = level;
  return JSON.stringify([rest, goal]);
}

function render(worlds) {
  const lines = worlds.map(({ id, levels }) => `    { id: '${id}', levels: [\n${levels.map(level => `      ${JSON.stringify(level)},`).join('\n')}\n    ] },`);
  return `// Generated by scripts/build_cut_the_rope_levels.js from scripts/cut_the_rope_levels/. Do not edit by hand.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RopeLevels = api;
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const WORLDS = [
${lines.join('\n')}
  ];
  const LEVELS = WORLDS.flatMap((world, w) => world.levels.map((level, i) => ({ ...level, world: w, index: i })));
  return { WORLDS, LEVELS, LEVELS_PER_WORLD: ${LEVELS_PER_WORLD} };
});
`;
}

function help(full) {
  const colour = process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb';
  const paint = (code, text) => (colour ? `\u001b[${code}m${text}\u001b[0m` : text);
  const lines = [
    'Usage: node scripts/build_cut_the_rope_levels.js [options]',
    '',
    paint('1;36', 'CUT THE ROPE // LEVEL BUILDER'),
    '',
    paint('1', 'QUICK START'),
    '  node scripts/build_cut_the_rope_levels.js              build and check every level',
    '  node scripts/build_cut_the_rope_levels.js --world 2    check one world, write nothing',
    '',
    paint('1', 'OPTIONS'),
    `  ${paint('32', '--world N')}   only world N (1-6); nothing is written`,
    `  ${paint('32', '--check')}     fail if levels.js is out of date; nothing is written`,
    `  ${paint('32', '-debug')}      print timings to stderr`,
    `  ${paint('32', '-h')}          this help; add --full for details`,
  ];
  if (full) {
    lines.push('', paint('1', 'DESIGNS'),
      '  scripts/cut_the_rope_levels/worldN.js exports an array of layouts, each with a plan of',
      "  [frame, move, index, value] moves. A frame of '?' is searched for (needs a fixed goal).",
      '  goal: [x, y], { y } (first crossing after the last move) or { at: frame }.',
      '  stars: optional route fractions or fixed points.',
      '', paint('1', 'CHECKS'),
      `  Three stars with the plan, no win without moves, every move has ${TOLERANCE} frames of slack`,
      `  (${STAR_TOLERANCE} to keep all three stars), every move matters, intro levels need their new`,
      '  mechanic, and nothing overlaps the bison, a rope peg or another control.',
      '', paint('1', 'EXIT STATUS'), '  0 all good, 1 a level has problems or levels.js is stale, 2 bad options.',
      '', paint('1', 'TROUBLESHOOTING'), '  "never crosses height": change the goal height or the move timing.',
      '  Reads and writes only files in this repository; no network.');
  }
  lines.push('', full ? '' : 'Details: -h --full');
  process.stdout.write(`${lines.join('\n').trimEnd()}\n`);
}

function main(argv) {
  if (argv.includes('-h') || argv.includes('--help')) {
    help(argv.includes('--full'));
    return 0;
  }
  let only = 0;
  const rest = [...argv];
  let verify = false;
  let debug = false;
  while (rest.length) {
    const option = rest.shift();
    let valid = true;
    if (option === '--world') {
      only = Number(rest.shift());
      valid = Number.isInteger(only) && only >= 1 && only <= WORLD_IDS.length;
    } else if (option === '--check') verify = true;
    else if (option === '-debug' || option === '--debug') debug = true;
    else valid = false;
    if (!valid) {
      process.stderr.write('Unknown option. See -h.\n');
      return 2;
    }
  }
  let failures = 0;
  const seen = new Map();
  const worlds = sources().filter(world => !only || world.number === only).map(({ id, number, designs }) => {
    const levels = designs.map((design, i) => {
      const started = Date.now();
      const name = `level ${(number - 1) * LEVELS_PER_WORLD + i + 1}`;
      let level = null;
      try {
        level = build(design);
        const problems = check(level);
        const twin = seen.get(fingerprint(level));
        if (twin) problems.push(`same layout as ${twin}`);
        seen.set(fingerprint(level), name);
        problems.forEach(problem => process.stderr.write(`${name}: ${problem}\n`));
        if (problems.length) failures += 1;
      } catch (error) {
        process.stderr.write(`${name}: ${error.message}\n`);
        failures += 1;
      }
      if (debug) process.stderr.write(`  ${name} took ${Date.now() - started} ms\n`);
      return level;
    }).filter(Boolean);
    process.stdout.write(`world ${number} (${id}): ${levels.length} levels\n`);
    return { id, levels };
  });
  if (failures) process.stderr.write(`${failures} level(s) need attention.${debug ? '' : ' Re-run with -debug for timings.'}\n`);
  if (only) return failures ? 1 : 0;
  const text = render(worlds);
  if (verify) {
    const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
    if (current !== text) {
      process.stderr.write('levels.js is out of date; run the builder.\n');
      return 1;
    }
  } else if (!failures) {
    fs.writeFileSync(OUTPUT, text);
  }
  return failures ? 1 : 0;
}

module.exports = { build, check, render, sources, window, TOLERANCE, LEVELS_PER_WORLD, WORLD_IDS };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
