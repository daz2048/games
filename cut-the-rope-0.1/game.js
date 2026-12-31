/* Screens, input, progress and the game loop. The rules live in engine.js. */
(() => {
  'use strict';

  const VERSION = 1;
  const STORAGE_KEY = 'gry_cut_the_rope_0_1';
  const $ = id => document.getElementById(id);
  const ui = Object.fromEntries(['playfield', 'stage', 'flat', 'overlay', 'levelname', 'levelstars', 'wallet', 'hint', 'notice', 'fatal',
    'hint-button', 'golden', 'language', 'shop-open', 'restart', 'sound', 'pause',
    'panel-menu', 'panel-levels', 'panel-result', 'panel-paused', 'play', 'open-levels', 'music',
    'world-tabs', 'level-grid', 'world-name', 'world-info', 'levels-back',
    'result-title', 'result-stars', 'result-detail', 'result-next', 'result-retry', 'result-levels',
    'resume', 'paused-restart', 'paused-levels',
    'shop', 'shop-close', 'shop-grid', 'shop-wallet', 'shop-status', 'tab-outfits', 'tab-wrappers', 'tab-trails',
  ].map(id => [id, $(id)]));

  function fatal(error) {
    ui.fatal.hidden = false;
    if (error) console.error(error);
  }

  const { RopeEngine: engine, RopeLevels, RopeSkins, RopeText, RopeDraw, RopeAudio } = window;
  if (!engine || !RopeLevels || !RopeSkins || !RopeText || !RopeDraw || !RopeAudio) {
    fatal(new Error('A Cut the Rope script failed to load'));
    return;
  }

  const { LEVELS, WORLDS, LEVELS_PER_WORLD } = RopeLevels;
  const { OUTFITS, WRAPPERS, TRAILS } = RopeSkins;
  const { FPS } = engine;
  const STEP = 1 / FPS;
  const SHOP = { outfits: OUTFITS, wrappers: WRAPPERS, trails: TRAILS };
  const SLOT = { outfits: 'outfit', wrappers: 'wrapper', trails: 'trail' };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const query = new URLSearchParams(location.search);
  const testing = query.has('test');

  // ---------- progress ----------
  let storageFailed = false;

  function defaults() {
    return {
      v: VERSION, stars: LEVELS.map(() => -1), coins: 0, owned: [], outfit: 'plain', wrapper: 'honey', trail: 'light',
      sound: true, music: true, language: (navigator.language || '').toLowerCase().startsWith('pl') ? 'pl' : 'en',
    };
  }

  function load() {
    const save = defaults();
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      console.warn('Could not read the save:', error);
    }
    if (!data || data.v !== VERSION) return save;
    if (Array.isArray(data.stars)) {
      data.stars.slice(0, LEVELS.length).forEach((value, i) => {
        if (Number.isInteger(value) && value >= 0 && value <= 3) save.stars[i] = value;
      });
    }
    if (Number.isInteger(data.coins) && data.coins >= 0) save.coins = data.coins;
    const known = new Set(Object.values(SHOP).flat().map(item => item.id));
    if (Array.isArray(data.owned)) save.owned = data.owned.filter(id => known.has(id));
    for (const [tab, slot] of Object.entries(SLOT)) {
      const item = SHOP[tab].find(entry => entry.id === data[slot]);
      if (item && (!item.price || save.owned.includes(item.id))) save[slot] = item.id;
    }
    if (typeof data.sound === 'boolean') save.sound = data.sound;
    if (typeof data.music === 'boolean') save.music = data.music;
    if (RopeText.LANGUAGES.includes(data.language)) save.language = data.language;
    return save;
  }

  const save = load();

  function store() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (error) {
      if (!storageFailed) notify(t('storageWarning'), 4000);
      storageFailed = true;
      console.warn('Could not save progress:', error);
    }
  }

  const t = (key, values) => RopeText.translate(save.language, key, values);
  const item = (tab, id = save[SLOT[tab]]) => SHOP[tab].find(entry => entry.id === id) || SHOP[tab][0];
  const unlocked = index => index % LEVELS_PER_WORLD === 0 || save.stars[index - 1] >= 0 || save.stars[index] >= 0;
  const nextToPlay = () => {
    const open = save.stars.findIndex(value => value < 0);
    return open < 0 ? 0 : open;
  };

  // ---------- state ----------
  const audio = RopeAudio.createAudio();
  audio.setEnabled(save.sound);
  audio.setMusic(save.music);

  let flat = null;
  try {
    flat = RopeDraw.createFlat({ canvas: ui.flat, engine });
  } catch (error) {
    fatal(error);
    return;
  }
  let view = null;

  const game = {
    screen: 'menu', index: nextToPlay(), world: null, level: null, clock: 0, accumulator: 0,
    stubs: [], falls: new Map(), swipe: [], selected: -1, showNumbers: false, hint: null, golden: null,
    ending: 0, candy: { x: 0, y: 0, scale: 1, angle: 0, visible: true }, tipShown: true, noticeTimer: 0,
    pointer: null, fails: 0, result: null,
  };

  // A finger or button still held must not act on a new or resumed level.
  function dropPointer() {
    game.pointer = null;
    game.swipe = [];
  }

  function notify(text, time = 2200) {
    ui.notice.textContent = text;
    ui.notice.hidden = false;
    clearTimeout(game.noticeTimer);
    game.noticeTimer = setTimeout(() => { ui.notice.hidden = true; }, time);
  }

  // ---------- level flow ----------
  function setStars(count) {
    ui.levelstars.textContent = '\u2605'.repeat(count) + '\u2606'.repeat(3 - count);
    ui.levelstars.setAttribute('aria-label', t('starsGot', { stars: count }));
  }

  function loadLevel(index, { hint = false } = {}) {
    if (index !== game.index) {
      game.fails = 0;
      ui.notice.hidden = true;
    }
    game.index = index;
    game.level = LEVELS[index];
    game.world = engine.createWorld(game.level);
    game.clock = 0;
    game.accumulator = 0;
    game.stubs = [];
    game.falls = new Map();
    dropPointer();
    game.selected = -1;
    game.golden = null;
    game.ending = 0;
    game.hint = hint ? { next: 0, ready: false } : null;
    Object.assign(game.candy, { x: game.world.candy.x, y: game.world.candy.y, scale: 1, angle: 0, visible: true });
    flat.reset();
    if (view) view.load(game.level, game.level.world, game.world);
    ui.levelname.textContent = String(index + 1);
    setStars(0);
    updateTip();
    updateTools();
  }

  function updateTip() {
    let text = '';
    if (game.screen === 'playing' && game.hint) {
      const action = game.level.solution[game.hint.next];
      const names = { cut: 'hintCut', pop: 'hintPop', puff: 'hintPuff', pin: 'hintPin', reel: 'hintReel', gravity: 'hintGravity' };
      text = !action ? '' : t(game.hint.ready ? names[action[1]] : 'hintWait', { n: (action[2] || 0) + 1 });
    } else if (game.screen === 'playing' && game.level.tip && game.world.state === 'playing') {
      text = t(game.level.tip);
    }
    ui.hint.textContent = text;
    ui.hint.hidden = !text;
  }

  function updateTools() {
    const playing = game.screen === 'playing' && game.world.state === 'playing' && !game.golden;
    ui['hint-button'].disabled = !playing;
    ui['hint-button'].setAttribute('aria-pressed', String(Boolean(game.hint)));
    ui.golden.disabled = !playing;
    ui.pause.disabled = game.screen !== 'playing' && game.screen !== 'paused';
    ui.pause.setAttribute('aria-pressed', String(game.screen === 'paused'));
    ui.restart.disabled = !['playing', 'paused', 'result'].includes(game.screen);
    ui.wallet.textContent = String(save.coins);
  }

  function show(screen) {
    game.screen = screen;
    if (screen !== 'playing') dropPointer();
    ui.overlay.hidden = screen === 'playing';
    for (const name of ['menu', 'levels', 'result', 'paused']) ui[`panel-${name}`].hidden = screen !== name;
    updateTip();
    updateTools();
    if (screen === 'menu') ui.play.focus();
    if (screen === 'paused') ui.resume.focus();
    if (screen === 'playing') ui.playfield.focus({ preventScroll: true });
    if (screen === 'levels') renderLevels(Math.floor(game.index / LEVELS_PER_WORLD));
  }

  function play(index, options) {
    audio.unlock();
    loadLevel(index, options);
    show('playing');
  }

  function restart() {
    if (!['playing', 'paused', 'result'].includes(game.screen)) return;
    audio.play('click');
    play(game.index);
  }

  function togglePause() {
    if (game.screen === 'playing' && game.world.state === 'playing') show('paused');
    else if (game.screen === 'paused') show('playing');
  }

  function toggleHint() {
    if (game.screen !== 'playing' || game.world.state !== 'playing' || game.golden) return;
    if (game.hint) {
      game.hint = null;
      notify(t('hintOff'));
      updateTip();
      updateTools();
    } else {
      play(game.index, { hint: true });
      notify(t('hintOn'), 3500);
    }
  }

  function describeResult() {
    const { stars, coins, title } = game.result;
    ui['result-title'].textContent = t(title);
    ui['result-stars'].setAttribute('aria-label', t('starsGot', { stars }));
    ui['result-detail'].textContent = [t('starsGot', { stars }), coins ? t('earned', { coins }) : ''].filter(Boolean).join(' \u00b7 ');
  }

  function finish() {
    const { world, index } = game;
    const stars = world.stars.filter(star => star.taken).length;
    const before = save.stars[index];
    const coins = (before < 0 ? 10 : 0) + Math.max(0, stars - Math.max(0, before)) * 5;
    save.stars[index] = Math.max(before, stars);
    save.coins += coins;
    store();
    game.fails = 0;
    const last = index === LEVELS.length - 1;
    game.result = { stars, coins, title: last && save.stars.every(value => value >= 0) ? 'allCleared' : 'cleared' };
    ui['result-stars'].replaceChildren(...[0, 1, 2].map(i => {
      const star = document.createElement('span');
      star.className = i < stars ? 'star earned' : 'star';
      star.textContent = '\u2605';
      star.setAttribute('aria-hidden', 'true');
      return star;
    }));
    describeResult();
    ui['result-next'].hidden = last;
    show('result');
    (last ? ui['result-levels'] : ui['result-next']).focus();
  }

  // ---------- engine events ----------
  function cutStub({ shape: points, x: cutX, y: cutY }) {
    let split = 9;
    if (cutX !== null) {
      let nearest = Infinity;
      points.forEach(([x, y], i) => {
        const distance = Math.hypot(x - cutX, y - cutY);
        if (distance < nearest) { nearest = distance; split = i; }
      });
    }
    split = Math.min(points.length - 3, Math.max(2, split));
    const chain = (part, pinned) => {
      const nodes = part.map(([x, y]) => ({ x, y, px: x, py: y }));
      const gap = Math.hypot(part[1][0] - part[0][0], part[1][1] - part[0][1]);
      return { points: nodes, gap, pinned, life: 1.5 };
    };
    const tail = points.slice(split + 1).reverse();
    game.stubs.push(chain(points.slice(0, split), 'anchor'));
    if (tail.length > 1) game.stubs.push(chain(tail, 'candy'));
  }

  function moveStubs(dt) {
    const { candy, gravity } = game.world;
    for (const stub of game.stubs) {
      stub.life -= dt;
      const { points } = stub;
      points.forEach((p, i) => {
        if (i === 0) {
          if (stub.pinned === 'candy') { p.x = candy.x; p.y = candy.y; }
          return;
        }
        const vx = (p.x - p.px) * 0.98;
        const vy = (p.y - p.py) * 0.98;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + gravity * 1100 * dt * dt;
      });
      for (let pass = 0; pass < 4; pass += 1) {
        for (let i = 1; i < points.length; i += 1) {
          const a = points[i - 1];
          const b = points[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const excess = (d - stub.gap) / d;
          if (i === 1) { b.x -= dx * excess; b.y -= dy * excess; }
          else { a.x += dx * excess / 2; a.y += dy * excess / 2; b.x -= dx * excess / 2; b.y -= dy * excess / 2; }
        }
      }
    }
    game.stubs = game.stubs.filter(stub => stub.life > 0);
    for (const fall of game.falls.values()) {
      fall.vy += 900 * dt;
      fall.y += fall.vy * dt;
    }
  }

  function emit(event) {
    const { type, ...detail } = event;
    const state = renderState(performance.now());
    flat.event(type, detail, state);
    if (view) view.event(type, detail, state);
    const { world } = game;
    if (type === 'cut') {
      cutStub(detail);
      audio.play('cut');
    } else if (type === 'spider-fall') {
      game.falls.set(detail.rope, { x: detail.x, y: detail.y, vy: -80 });
    } else if (type === 'star') {
      const count = world.stars.filter(star => star.taken).length;
      setStars(count);
      audio.play('star', count - 1);
    } else if (type === 'win') {
      audio.play('chomp');
      audio.play('win');
      game.ending = 1.5;
      updateTip();
      updateTools();
    } else if (type === 'lose') {
      audio.play('lose');
      game.ending = 1.5;
      game.fails += 1;
      const reason = t({ gone: 'lostGone', thorn: 'lostThorn', spider: 'lostSpider' }[detail.reason]);
      notify(game.fails >= 3 && !game.hint ? `${reason} ${t('stuck')}` : reason, game.fails >= 3 ? 3000 : 1500);
      updateTip();
      updateTools();
    } else {
      audio.play(type);
    }
  }

  const flush = () => game.world.events.splice(0).forEach(emit);

  // ---------- actions ----------
  // A short drag turns a winch a long way, and dragging to the top of the screen always reaches its shortest rope.
  const winchGain = (rope, length) => Math.max(2.5, (length - rope.winch.min) / Math.max(20, rope.y - 16));

  // In hint mode a drag counts once it reaches or passes the mark.
  function matches(action, [, type, index = 0, value = 0]) {
    if (action[0] !== type) return false;
    if (type === 'pop') return true;
    if ((action[1] || 0) !== index) return false;
    const rope = game.world.ropes[index];
    if (type === 'pin') return (action[2] - value) * Math.sign(value - rope.pin.t) >= -0.06;
    if (type === 'reel') return (action[2] - value) * Math.sign(value - rope.length) >= -8;
    return true;
  }

  function doAction(action) {
    if (game.screen !== 'playing' || game.golden || game.world.state !== 'playing') return false;
    if (game.hint) {
      const wanted = game.level.solution[game.hint.next];
      if (!game.hint.ready || !wanted || !matches(action, wanted)) return false;
      action = wanted.slice(1);
      game.hint.next += 1;
      game.hint.ready = false;
    }
    const done = engine.act(game.world, action);
    if (done) {
      if (action[0] === 'pin' || action[0] === 'reel') audio.play('drag');
      flush();
      updateTip();
    }
    return done;
  }

  // ---------- Golden Żubr ----------
  function goGolden() {
    if (game.screen !== 'playing' || game.golden || game.world.state !== 'playing') return;
    game.hint = null;
    const targets = game.world.stars.map((star, i) => ({ star: i })).filter(entry => !game.world.stars[entry.star].taken);
    game.golden = { time: 0, targets: [...targets, { candy: true }], lassos: [], quick: reducedMotion.matches, fireworks: 0 };
    audio.play('gold');
    notify(t('goldenGo'), 1800);
    updateTip();
    updateTools();
  }

  function goldenStep(dt) {
    const { golden, world } = game;
    golden.time += golden.quick ? dt * 4 : dt;
    golden.lassos = [];
    const hand = { x: world.goal.x, y: world.goal.y - 30 };
    const lead = 0.6;
    const each = 0.34;
    if (golden.time < lead) return;
    const at = (golden.time - lead) / each;
    const current = Math.floor(at);
    const starCount = golden.targets.length - 1;
    for (let i = 0; i < Math.min(current + 1, starCount); i += 1) {
      const star = world.stars[golden.targets[i].star];
      const reach = i < current ? 1 : at - current;
      if (reach >= 0.55 && !star.taken) {
        star.taken = true;
        emit({ type: 'star', star: golden.targets[i].star });
      }
      if (i === current) {
        const out = reach < 0.55 ? reach / 0.55 : 1 - (reach - 0.55) / 0.45;
        golden.lassos.push({ x1: hand.x, y1: hand.y, x2: hand.x + (star.x - hand.x) * out, y2: hand.y + (star.y - hand.y) * out });
      }
    }
    if (current >= starCount && world.state === 'playing') {
      const pull = Math.min(1, (at - starCount) / 2.4);
      if (!golden.from) golden.from = { x: game.candy.x, y: game.candy.y };
      const reach = Math.min(1, pull * 2.5);
      const haul = Math.max(0, (pull - 0.4) / 0.6);
      game.candy.x = golden.from.x + (world.goal.x - golden.from.x) * haul * haul;
      game.candy.y = golden.from.y + (world.goal.y - golden.from.y) * haul * haul;
      world.candy.x = world.candy.px = game.candy.x;
      world.candy.y = world.candy.py = game.candy.y;
      golden.lassos.push({ x1: hand.x, y1: hand.y, x2: hand.x + (game.candy.x - hand.x) * reach, y2: hand.y + (game.candy.y - hand.y) * reach });
      if (pull >= 1) {
        world.ropes.forEach((rope, i) => { if (rope.attached) engine.act(world, ['cut', i]); });
        world.bubble = null;
        flush();
        world.state = 'won';
        golden.lassos = [];
        emit({ type: 'win' });
        game.ending = golden.quick ? 0.6 : 2.1;
      }
    }
  }

  function fireworks(dt) {
    const { golden } = game;
    if (!golden || game.world.state !== 'won' || golden.quick) return;
    golden.fireworks -= dt;
    if (golden.fireworks > 0) return;
    golden.fireworks = 0.22;
    const colors = [['#ffd23d', '#fff6b0'], ['#ff5a6e', '#ffb0bc'], ['#5ac8ff', '#e8fbff'], ['#8adf4a', '#f4ffd0']][Math.floor(Math.random() * 4)];
    emit({ type: 'firework', x: 120 + Math.random() * 720, y: 60 + Math.random() * 220, colors });
  }

  // ---------- loop ----------
  function tick() {
    const { world } = game;
    if (game.golden) {
      goldenStep(STEP);
    } else if (world.state === 'playing') {
      if (game.hint) {
        const wanted = game.level.solution[game.hint.next];
        if (wanted && world.frame >= wanted[0]) {
          if (!game.hint.ready) {
            game.hint.ready = true;
            updateTip();
          }
          return;
        }
      }
      if (testing && game.auto) {
        while (game.auto.length && game.auto[0][0] <= world.frame) doAction(game.auto.shift().slice(1));
      }
      engine.step(world).forEach(emit);
    }
  }

  function moveCandy(dt) {
    const { world, candy } = game;
    if (game.golden && world.state === 'playing') return;
    if (world.state === 'playing') {
      candy.angle += (world.candy.x - candy.x) / 26;
      candy.x = world.candy.x;
      candy.y = world.candy.y;
    } else if (world.state === 'won') {
      const pull = Math.min(1, dt * 14);
      candy.x += (world.goal.x - candy.x) * pull;
      candy.y += (world.goal.y + 6 - candy.y) * pull;
      candy.scale = Math.max(0, candy.scale - dt * 4);
      candy.visible = candy.scale > 0;
    } else if (world.reason !== 'gone') {
      candy.visible = false;
    }
  }

  function bisonState() {
    const { world } = game;
    const near = Math.hypot(world.candy.x - world.goal.x, world.candy.y - world.goal.y) < 150;
    return {
      mood: world.state === 'won' ? 'happy' : world.state === 'lost' ? 'sad' : near ? 'open' : 'idle',
      look: [world.candy.x, world.candy.y],
      time: game.clock,
    };
  }

  function hintState() {
    const { hint, world } = game;
    if (!hint) return null;
    const action = game.level.solution[hint.next];
    if (!action) return null;
    const [, type, index = 0, value = 0] = action;
    const rope = world.ropes[index];
    let at = null;
    let ghost = null;
    if (type === 'cut' && rope.attached) {
      const [x, y] = RopeDraw.ropePoint(engine.ropeShape(world, index, 18), 0.7);
      at = { x, y };
    } else if (type === 'pop') at = world.candy;
    else if (type === 'puff') at = world.bellows[index];
    else if (type === 'gravity') at = world.switches[index];
    else if (type === 'pin') { at = rope; ghost = engine.railPoint(rope.pin.rail, value); }
    else if (type === 'reel') { at = rope; ghost = { x: rope.x, y: rope.y + (value - rope.length) / winchGain(rope, rope.length) }; }
    return { at, ghost, ready: hint.ready };
  }

  // Things the keyboard can select: sliding pins, winches, bellows, gravity crystals and the bubble.
  function controls() {
    const { world } = game;
    const list = [];
    world.ropes.forEach((rope, index) => {
      if (!rope.attached) return;
      if (rope.pin) list.push({ type: 'pin', index, name: 'thingPin', x: rope.x, y: rope.y });
      if (rope.winch) list.push({ type: 'reel', index, name: 'thingWinch', x: rope.x, y: rope.y });
    });
    world.bellows.forEach((b, index) => list.push({ type: 'puff', index, name: 'thingBellows', x: b.x, y: b.y }));
    world.switches.forEach((s, index) => list.push({ type: 'gravity', index, name: 'thingSwitch', x: s.x, y: s.y }));
    if (world.bubble !== null) list.push({ type: 'pop', index: 0, name: 'thingBubble', x: world.candy.x, y: world.candy.y });
    return list;
  }

  function renderState(now) {
    const list = game.selected >= 0 ? controls() : [];
    return {
      world: game.world,
      worldIndex: game.level.world,
      time: game.clock,
      now,
      candy: game.candy,
      stubs: game.stubs,
      falls: game.falls,
      swipe: game.swipe,
      bison: bisonState(),
      outfit: item('outfits', game.golden ? 'golden' : save.outfit),
      wrapper: item('wrappers'),
      trail: item('trails'),
      golden: game.golden,
      hint: hintState(),
      selected: list[game.selected] || null,
      showNumbers: game.showNumbers || Boolean(game.hint),
      reducedMotion: reducedMotion.matches,
    };
  }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, last ? (now - last) / 1000 : STEP);
    last = now;
    const active = game.screen === 'playing';
    if (active || game.screen === 'menu' || game.screen === 'result') game.clock += dt;
    if (active) {
      game.accumulator = Math.min(game.accumulator + dt, 0.25);
      while (game.accumulator >= STEP) {
        tick();
        game.accumulator -= STEP;
      }
      fireworks(dt);
      if (game.world.state !== 'playing') {
        game.ending -= dt;
        if (game.ending <= 0) {
          if (game.world.state === 'won') finish();
          else loadLevel(game.index, { hint: Boolean(game.hint) });
        }
      }
    } else if (game.screen === 'result') {
      fireworks(dt);
    }
    if (game.screen !== 'paused') {
      moveStubs(dt);
      moveCandy(dt);
    }
    game.swipe = game.swipe.filter(point => now - point.at < 180);
    const state = renderState(now);
    const step = game.screen === 'paused' ? 0 : dt;
    if (view) {
      try {
        view.render(state, step);
      } catch (error) {
        dropView(error);
      }
    }
    flat.render(state, step, { scene: !view });
  }

  // ---------- 3D view ----------
  function dropView(error) {
    if (error) console.error(error);
    if (view) {
      const old = view;
      view = null;
      old.dispose();
    }
    ui.playfield.classList.remove('is-3d');
    flat.resize();
  }

  async function startView() {
    try {
      const { createView } = await import('./view3d.js?v=1');
      const created = createView({ canvas: ui.stage, engine, onLost: dropView });
      created.resize();
      created.load(game.level, game.level.world, game.world);
      view = created;
      ui.playfield.classList.add('is-3d');
    } catch (error) {
      console.warn('3D view unavailable, using the 2D view:', error);
    }
  }

  // ---------- input ----------
  function toWorld(event) {
    const box = ui.flat.getBoundingClientRect();
    return { x: (event.clientX - box.left) * engine.WIDTH / box.width, y: (event.clientY - box.top) * engine.HEIGHT / box.height };
  }

  const near = (a, b, radius) => Math.hypot(a.x - b.x, a.y - b.y) <= radius;

  function hit(point) {
    const radius = { pin: 26, reel: 30, puff: 40, gravity: 36, pop: 40 };
    return controls().find(control => near(point, control, radius[control.type]));
  }

  function useControl(control) {
    if (control.type === 'puff' || control.type === 'gravity') doAction([control.type, control.index]);
    else if (control.type === 'pop') doAction(['pop']);
  }

  ui.flat.addEventListener('pointerdown', event => {
    audio.unlock();
    if (game.screen !== 'playing' || game.pointer || event.button > 0) return;
    event.preventDefault();
    ui.playfield.focus({ preventScroll: true });
    game.showNumbers = false;
    const point = toWorld(event);
    const control = hit(point);
    const pointer = { id: event.pointerId, start: point, last: point, mode: 'swipe', travelled: 0 };
    game.pointer = pointer;
    try {
      ui.flat.setPointerCapture(event.pointerId);
    } catch (error) {
      console.debug('Pointer capture unavailable:', error);
    }
    if (control && (control.type === 'pin' || control.type === 'reel')) {
      const rope = game.world.ropes[control.index];
      pointer.mode = control.type;
      pointer.index = control.index;
      pointer.base = control.type === 'reel' ? rope.length : 0;
      pointer.gain = control.type === 'reel' ? winchGain(rope, rope.length) : 1;
    } else if (control && control.type === 'pop') {
      // A tap pops the bubble; a swipe that starts there still cuts.
      pointer.bubble = true;
    } else if (control) {
      pointer.mode = 'press';
      useControl(control);
    } else {
      game.swipe.push({ ...point, at: performance.now() });
    }
  });

  ui.flat.addEventListener('pointermove', event => {
    const { pointer } = game;
    if (!pointer || event.pointerId !== pointer.id || game.screen !== 'playing') return;
    const point = toWorld(event);
    pointer.travelled += Math.hypot(point.x - pointer.last.x, point.y - pointer.last.y);
    if (pointer.mode === 'pin') {
      const rope = game.world.ropes[pointer.index];
      const [x1, y1, x2, y2] = rope.pin.rail;
      const length = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const value = Math.min(1, Math.max(0, ((point.x - x1) * (x2 - x1) + (point.y - y1) * (y2 - y1)) / length));
      if (Math.abs(value - rope.pin.target) > 0.01) doAction(['pin', pointer.index, value]);
    } else if (pointer.mode === 'reel') {
      const rope = game.world.ropes[pointer.index];
      const wanted = pointer.base + (point.y - pointer.start.y) * pointer.gain;
      const value = Math.min(rope.winch.max, Math.max(rope.winch.min, wanted));
      if (Math.abs(value - rope.winch.target) > 3) doAction(['reel', pointer.index, value]);
    } else if (pointer.mode === 'swipe') {
      const now = performance.now();
      game.swipe.push({ ...point, at: now });
      if (Math.random() < 0.5) flat.spark(point.x, point.y, item('trails'));
      cutAcross(pointer.last, point);
    }
    pointer.last = point;
  });

  function cutAcross(from, to) {
    const { world } = game;
    if (game.golden || world.state !== 'playing') return false;
    if (!game.hint) {
      const cut = engine.cutAlong(world, from.x, from.y, to.x, to.y);
      flush();
      return cut.length > 0;
    }
    const wanted = game.level.solution[game.hint.next];
    if (!wanted || wanted[1] !== 'cut' || !engine.crossing(world, wanted[2], from.x, from.y, to.x, to.y)) return false;
    return doAction(['cut', wanted[2]]);
  }

  function release(event) {
    const { pointer } = game;
    if (!pointer || event.pointerId !== pointer.id) return;
    const tap = event.type === 'pointerup' && pointer.mode === 'swipe' && pointer.travelled < 10 && game.screen === 'playing';
    if (tap && pointer.bubble) {
      doAction(['pop']);
    } else if (tap) {
      // A tap on a rope cuts it too.
      const { x, y } = pointer.start;
      if (!cutAcross({ x: x - 10, y }, { x: x + 10, y })) cutAcross({ x, y: y - 10 }, { x, y: y + 10 });
    }
    game.pointer = null;
  }
  ui.flat.addEventListener('pointerup', release);
  ui.flat.addEventListener('pointercancel', release);
  ui.flat.addEventListener('lostpointercapture', release);

  function nudge(dx, dy) {
    const list = controls();
    let control = list[game.selected];
    if (!control || (control.type !== 'pin' && control.type !== 'reel')) control = list.find(c => c.type === 'pin' || c.type === 'reel');
    if (!control) return false;
    const rope = game.world.ropes[control.index];
    if (game.hint) {
      const wanted = game.level.solution[game.hint.next];
      if (wanted && wanted[1] === control.type) doAction(wanted.slice(1));
    } else if (control.type === 'pin') {
      const [x1, y1, x2, y2] = rope.pin.rail;
      const along = dx * (x2 - x1) + dy * (y2 - y1);
      if (along) doAction(['pin', control.index, rope.pin.target + Math.sign(along) * 40 / Math.hypot(x2 - x1, y2 - y1)]);
    } else if (dy) {
      doAction(['reel', control.index, rope.winch.target + dy * 24]);
    }
    return true;
  }

  function gameKey(event) {
    const key = event.key;
    if (/^[1-9]$/.test(key)) {
      game.showNumbers = true;
      doAction(['cut', Number(key) - 1]);
      return true;
    }
    if (key === 'Tab' && event.target === ui.playfield) {
      const count = controls().length;
      const next = game.selected + (event.shiftKey ? -1 : 1);
      if (!count || next >= count || next < -1) {
        game.selected = -1;
        return false; // let focus move on
      }
      game.selected = next;
      game.showNumbers = true;
      const control = controls()[next];
      if (control) notify(t('selected', { thing: t(control.name) }), 1200);
      return true;
    }
    if (key === ' ' || key === 'Enter') {
      if (event.target !== ui.playfield && event.target !== document.body) return false;
      const list = controls();
      const control = list[game.selected] || list.find(c => c.type === 'pop') || list.find(c => c.type === 'puff') || list.find(c => c.type === 'gravity');
      if (control) useControl(control);
      return true;
    }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (arrows[key]) return nudge(...arrows[key]);
    return false;
  }

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (ui.shop.open) {
      if (event.key.toLowerCase() === 'b') { event.preventDefault(); ui.shop.close(); }
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      if (document.fullscreenElement) return;
      event.preventDefault();
      location.href = '../index.html';
      return;
    }
    if (event.repeat && !key.startsWith('arrow')) return;
    // Keyboard players need to see which number belongs to which rope.
    game.showNumbers = true;
    const commands = { r: restart, p: togglePause, s: toggleSound, b: openShop, t: toggleHint, m: goGolden, l: toggleLanguage };
    if (commands[key]) {
      event.preventDefault();
      commands[key]();
    } else if (game.screen === 'playing' && gameKey(event)) {
      event.preventDefault();
    }
  });

  document.addEventListener('visibilitychange', () => {
    audio.pause(document.hidden);
    if (document.hidden && game.screen === 'playing' && game.world.state === 'playing') show('paused');
  });

  // ---------- panels ----------
  function toggleSound() {
    save.sound = !save.sound;
    audio.setEnabled(save.sound);
    ui.sound.setAttribute('aria-pressed', String(save.sound));
    store();
    audio.play('click');
  }

  function translatePage() {
    document.documentElement.lang = save.language;
    for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = t(element.dataset.i18n);
    for (const element of document.querySelectorAll('[data-i18n-title]')) {
      element.title = t(element.dataset.i18nTitle);
      element.setAttribute('aria-label', element.title);
    }
    for (const element of document.querySelectorAll('[data-i18n-aria]')) element.setAttribute('aria-label', t(element.dataset.i18nAria));
    ui.language.textContent = save.language.toUpperCase();
    ui.music.textContent = `${t('music')}: ${t(save.music ? 'on' : 'off')}`;
    ui.music.setAttribute('aria-pressed', String(save.music));
  }

  function toggleLanguage() {
    save.language = save.language === 'en' ? 'pl' : 'en';
    store();
    translatePage();
    setStars(game.world.stars.filter(star => star.taken).length);
    updateTip();
    if (game.screen === 'levels') renderLevels(shownWorld);
    if (game.screen === 'result') describeResult();
    if (ui.shop.open) renderShop();
  }

  let shownWorld = 0;
  function renderLevels(worldIndex) {
    shownWorld = worldIndex;
    ui['world-tabs'].replaceChildren(...WORLDS.map((entry, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = `world-tab world-${i + 1}`;
      tab.textContent = String(i + 1);
      tab.title = t(`world${i + 1}`);
      tab.setAttribute('aria-label', t(`world${i + 1}`));
      tab.setAttribute('aria-pressed', String(i === worldIndex));
      tab.addEventListener('click', () => {
        audio.play('click');
        renderLevels(i);
        ui['world-tabs'].children[i].focus();
      });
      return tab;
    }));
    const from = worldIndex * LEVELS_PER_WORLD;
    const levels = WORLDS[worldIndex].levels;
    const total = levels.reduce((sum, level, i) => sum + Math.max(0, save.stars[from + i]), 0);
    ui['world-name'].textContent = t(`world${worldIndex + 1}`);
    ui['world-info'].textContent = `${t(`worldNew${worldIndex + 1}`)} \u00b7 ${t('worldStars', { stars: total, total: levels.length * 3 })}`;
    ui['level-grid'].replaceChildren(...levels.map((level, i) => {
      const index = from + i;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level';
      button.disabled = !unlocked(index);
      const stars = save.stars[index];
      const number = document.createElement('b');
      number.textContent = String(index + 1);
      const row = document.createElement('span');
      row.textContent = button.disabled ? '\ud83d\udd12' : '\u2605'.repeat(Math.max(0, stars)) + '\u2606'.repeat(3 - Math.max(0, stars));
      row.setAttribute('aria-hidden', 'true');
      button.append(number, row);
      button.setAttribute('aria-label', button.disabled ? t('levelLocked', { n: index + 1 })
        : stars >= 0 ? t('levelStars', { n: index + 1, stars }) : t('levelName', { n: index + 1 }));
      if (stars >= 0) button.classList.add('done');
      button.addEventListener('click', () => play(index));
      return button;
    }));
  }

  let shopTab = 'outfits';
  function preview(tab, entry) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 160;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    if (tab === 'outfits') {
      ctx.setTransform(1.15, 0, 0, 1.15, 96 - 480 * 1.15, 92 - 300 * 1.15);
      RopeDraw.drawBison(ctx, { x: 480, y: 316 }, { mood: 'idle', look: [480, 200], time: 0, preview: true }, entry);
    } else if (tab === 'wrappers') {
      RopeDraw.drawCandy(ctx, 96, 80, 44, entry);
    } else {
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i += 1) {
        ctx.strokeStyle = entry.colors[i % entry.colors.length];
        ctx.lineWidth = 3 + i;
        ctx.beginPath();
        ctx.moveTo(24 + i * 12, 130 - i * 9 + Math.sin(i / 2) * 14);
        ctx.lineTo(36 + i * 12, 130 - (i + 1) * 9 + Math.sin((i + 1) / 2) * 14);
        ctx.stroke();
      }
    }
    return canvas;
  }

  function renderShop() {
    ui['shop-wallet'].textContent = String(save.coins);
    for (const tab of Object.keys(SHOP)) ui[`tab-${tab}`].setAttribute('aria-pressed', String(tab === shopTab));
    ui['shop-grid'].replaceChildren(...SHOP[shopTab].map(entry => {
      const owned = !entry.price || save.owned.includes(entry.id);
      const used = save[SLOT[shopTab]] === entry.id;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = used ? 'card used' : 'card';
      button.dataset.id = entry.id;
      const name = document.createElement('b');
      name.textContent = entry.name[save.language];
      const action = document.createElement('span');
      action.textContent = used ? t('using') : owned ? t('use') : t('price', { price: entry.price });
      button.append(preview(shopTab, entry), name, action);
      button.setAttribute('aria-pressed', String(used));
      button.addEventListener('click', () => choose(entry));
      return button;
    }));
  }

  function choose(entry) {
    const owned = !entry.price || save.owned.includes(entry.id);
    const name = entry.name[save.language];
    if (!owned && save.coins < entry.price) {
      ui['shop-status'].textContent = t('needCoins', { coins: entry.price - save.coins });
      return;
    }
    if (!owned) {
      save.coins -= entry.price;
      save.owned.push(entry.id);
      audio.play('star', 1);
    } else {
      audio.play('click');
    }
    save[SLOT[shopTab]] = entry.id;
    store();
    renderShop();
    updateTools();
    ui['shop-status'].textContent = t(owned ? 'chosen' : 'bought', { name });
    ui['shop-grid'].querySelector(`[data-id="${entry.id}"]`).focus();
  }

  function openShop() {
    if (ui.shop.open) return;
    if (game.screen === 'playing' && game.world.state === 'playing') show('paused');
    ui['shop-status'].textContent = '';
    renderShop();
    ui.shop.showModal();
  }

  const on = (name, handler) => ui[name].addEventListener('click', event => {
    audio.unlock();
    handler(event);
  });
  on('play', () => play(nextToPlay()));
  on('open-levels', () => { audio.play('click'); show('levels'); });
  on('music', () => {
    save.music = !save.music;
    audio.setMusic(save.music);
    store();
    translatePage();
  });
  on('levels-back', () => { audio.play('click'); show('menu'); });
  on('result-next', () => play(Math.min(LEVELS.length - 1, game.index + 1)));
  on('result-retry', () => play(game.index));
  on('result-levels', () => show('levels'));
  on('resume', () => show('playing'));
  on('paused-restart', restart);
  on('paused-levels', () => show('levels'));
  on('restart', restart);
  on('pause', togglePause);
  on('sound', toggleSound);
  on('language', toggleLanguage);
  on('hint-button', toggleHint);
  on('golden', goGolden);
  on('shop-open', openShop);
  on('shop-close', () => ui.shop.close());
  for (const tab of Object.keys(SHOP)) {
    on(`tab-${tab}`, () => {
      shopTab = tab;
      ui['shop-status'].textContent = '';
      renderShop();
    });
  }

  // ---------- start ----------
  const requested = Number(query.get('level'));
  if (Number.isInteger(requested) && requested >= 1 && requested <= LEVELS.length && (testing || unlocked(requested - 1))) {
    game.index = requested - 1;
  }
  translatePage();
  ui.sound.setAttribute('aria-pressed', String(save.sound));
  loadLevel(game.index);
  show('menu');
  const resize = () => {
    flat.resize();
    if (view) view.resize();
  };
  if (window.ResizeObserver) new ResizeObserver(resize).observe(ui.playfield);
  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
  startView();

  // Hooks for automated browser play-testing: add ?test to the address.
  if (testing) {
    window.ropeTest = {
      levels: LEVELS.length,
      play,
      act: doAction,
      solve(index) {
        play(index);
        game.auto = game.level.solution.map(action => [...action]);
      },
      state: () => ({
        screen: game.screen, level: game.index + 1, state: game.world.state, reason: game.world.reason, frame: game.world.frame,
        stars: game.world.stars.filter(star => star.taken).length, view: view ? '3d' : '2d', hint: game.hint && game.hint.ready,
        render: view ? view.info() : null,
      }),
      // Advances the simulation without waiting for animation frames.
      advance(frames) {
        for (let i = 0; i < frames && game.screen === 'playing' && game.world.state === 'playing'; i += 1) tick();
      },
      // The next hinted move and where it is on screen, for driving the game with real input.
      target() {
        const hint = hintState();
        return hint && hint.ready ? { action: game.level.solution[game.hint.next], at: { x: hint.at.x, y: hint.at.y }, ghost: hint.ghost } : null;
      },
      save,
    };
  }
})();
