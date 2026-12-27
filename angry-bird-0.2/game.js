(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const ui = Object.fromEntries(['game', 'overlay', 'sound', 'pause', 'restart', 'shop-open', 'shop-close', 'shop', 'shop-grid',
    'shop-wallet', 'shop-status', 'wallet', 'score', 'levelname', 'birdsleft', 'hint', 'notice', 'fatal',
    'panel-menu', 'panel-levels', 'panel-result', 'panel-paused', 'play', 'open-levels', 'level-grid', 'result-title',
    'result-stars', 'result-detail', 'result-next', 'result-retry', 'result-levels', 'resume', 'paused-levels', 'levels-back', 'levels-prev', 'levels-next', 'levels-title', 'wasteland', 'stage', 'playfield', 'tab-skins', 'tab-birds', 'weapons', 'combo',
  ].map(id => [id, $(id)]));

  function fatal(error) {
    ui.fatal.hidden = false;
    if (error) console.error(error);
  }

  if (!window.AngryLevels || !window.AngrySkins || !window.AngryFlock || !window.Phaser) {
    fatal(new Error(!window.AngryLevels ? 'Angry Bird level data failed to load' : !window.AngrySkins ? 'Angry Bird skins failed to load' : !window.AngryFlock ? 'Angry Bird shop birds failed to load' : 'Phaser failed to load'));
    return;
  }
  const { WORLD, SLING, MATERIALS, BIRDS, PIG, BOSSES, BOAR_TYPES, LEVEL_COUNT, buildLevel, starsFor } = window.AngryLevels;

  const STORAGE_KEY = 'gry_angry_bird_0_2';
  // Name and level button colours for each setting, in the same order as THEMES in themes3d.js.
  const CHAPTERS = [
    ['Meadow', '#f4ffe0', '#bfe58c'], ['Autumn forest', '#fff1d2', '#f6bd6c'], ['Sunset hills', '#ffe6d6', '#ff9f8c'],
    ['Moonlit night', '#e4ecff', '#9db4ea'], ['Dark forest', '#d4f2df', '#6fb48c'], ['Snowy valley', '#ffffff', '#c4def0'],
    ['Sunny beach', '#fff6d8', '#7fd6e4'], ['Golden desert', '#fff2d0', '#e8bd70'], ['Candy land', '#fff0fa', '#ffa8dc'],
    ['Haunted woods', '#eee2ff', '#b48ad0'], ['Wild jungle', '#eaffd0', '#74c46a'], ['Volcano', '#ffe2d0', '#f07a4a'],
    ['Under the sea', '#e0fbff', '#5fc0e0'], ['Cherry blossom', '#fff4f8', '#ffb0d0'], ['Crystal cave', '#ece4ff', '#9a84e0'],
    ['Savanna', '#fff4d0', '#e0b450'], ['Moon base', '#f2f4fa', '#a8aec4'], ['Mushroom valley', '#fff0e4', '#f08a78'],
    ['Misty swamp', '#f4f6d0', '#a4b464'], ['Northern lights', '#e0fff4', '#6ad8c0'], ['Neon city', '#ffe6fa', '#d47ae0'],
    ['Cloud kingdom', '#ffffff', '#b4d8ff'], ['Stormy hills', '#eaf0f4', '#94a8b8'], ['Golden kingdom', '#fffbe0', '#ffcc3a'],
    ['Golden Wasteland', '#fff0a0', '#d08a10'],
  ];
  const LEVELS_PER_CHAPTER = 5;
  const LEVELS_PER_PAGE = 50;
  const LEVELS_PER_BOSS = 25;
  const DAMAGE = { threshold: 3, scale: 3 };
  const FATAL_FALL = 3; // boar heights
  const CRUSH = { length: 100, speed: 2.5, bossDamage: 90 };
  const BOOST_SPEED = 20;
  const BLAST = { radius: 100, damage: 140, push: 9 };
  const EGG_BLAST = { radius: 80, damage: 120, push: 8 };
  const FIRE_BLAST = { radius: 150, damage: 180, push: 11 };
  const GUST = { reach: 280, push: 9 };
  const DIVE_SPEED = 22;
  const DRILL_BLOCKS = 4;
  const GOLDEN_DRILL = 8;
  // Times in milliseconds from the moment the treasure bird uses its power.
  const STORM = { slowMotion: 0.06, slowFor: 800, lightning: 170, rain: 800, diamonds: 12, diamondFall: 420, finale: 1950, judgement: 700, bigBang: 1500 };
  const ARMY = 14; // golden birds besides the leader
  const GIANT = { from: -360, to: 1380 };
  const BLESSED = { score: 10, coins: 3 };
  // The treasure bird flies and fights by himself; holding the mouse button takes over. Times in milliseconds.
  const PILOT = { speed: 17, laserWidth: 26, eyes: { x: 29, y: 9 }, travel: 420, rest: 320, swoop: 520, lock: 4000, hintTime: 5000, maxTime: 60000, scale: 1.8, growth: 0.32 };
  // The boars that attack him. He gains a power level every `perLevel` knockouts and fires one more weapon with each.
  const RUSH = { total: 40, first: 900, every: 170, most: 15, perLevel: 9 };
  const POWER_TITLES = ['', '', 'POWER x2', 'POWER x3', 'MAX POWER'];
  const MAX_POWER = POWER_TITLES.length - 1;
  // Share of its health the Mega Boar loses per hit, and the shortest time between hits.
  // The M Pig's duel with the treasure bird in the last level. Times in milliseconds.
  const DUEL = { hearts: 6, calm: 635, angry: 435, speed: 0.4, turn: 0.0005, reach: 38, heal: 0.03 };
  // With 99,999,999 health a hit has to be worth millions, or nobody could ever win. `hits` is how many divine
  // hits a boar takes, `grit` is the ordinary damage that would defeat it.
  const WASTELAND = {
    boar: { hits: 6, grit: 60 }, boss: { hits: 32, grit: 400 }, divine: { hits: 320, grit: 120 },
    wave: 5, most: 26, guards: ['king', 'iron', 'crystal', 'dragon', 'robot', 'demon', 'viking', 'samurai', 'knight', 'pharaoh'],
  };
  const DUEL_HINT = 'The M PIG fights back! Every hit costs a heart. Hold click to steer and dodge.';
  const MEGA = { x: 740, hit: 1 / 40, guard: 75 };
  const PILOT_HINT = 'Boars are attacking! He gets stronger with every KO. Hold click to take over. Space: Golden Storm!';
  // `fire` names the scene method, `every` is the time between shots in milliseconds, `burst` is how many he fires in one go.
  const WEAPONS = [
    { name: 'Laser', icon: '\u{1F441}\uFE0F', fire: 'fireLaser', every: 90, burst: 2 },
    { name: 'Fireballs', icon: '\u{1F525}', fire: 'fireBall', every: 150, burst: 3 },
    { name: 'Ice', icon: '\u2744\uFE0F', fire: 'fireIce', every: 110, burst: 3 },
    { name: 'Tornado', icon: '\u{1F32A}\uFE0F', fire: 'fireTornado', every: 800, burst: 1 },
    { name: 'Meteors', icon: '\u2604\uFE0F', fire: 'fireMeteor', every: 210, burst: 3 },
    { name: 'Black hole', icon: '\u{1F573}\uFE0F', fire: 'fireHole', every: 300, burst: 1 },
  ];
  const FIREBALL_BLAST = { radius: 62, damage: 120, push: 7 };
  const ICE = { reach: 330, spread: 0.42, shatterAfter: 480 };
  const TORNADO = { life: 2800, reach: 78, smashAfter: 620, most: 3 };
  const METEOR = { fall: 480, blast: { radius: 115, damage: 200, push: 11 } };
  const HOLE = { life: 1500, reach: 360 };
  const standing = item => item.active && !item.dead && item.hp > 0;
  const BEAM = { from: 330, to: 1000, steps: 18 };
  const BOSS_COINS = 100;
  const BOMB_BLAST = { radius: 95, damage: 120, push: 9 };
  const FLOAT_SPEED = 1.3;
  const BUBBLE_GRACE = 350; // ms without damage after a bubble pops
  const DEFAULT_HINT = ui.hint.textContent;
  const GRAVITY_STEP = 0.001 * (1000 / 60) ** 2;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const debugMode = new URLSearchParams(location.search).has('test');

  const { SKINS } = window.AngrySkins;
  const { FLOCK, EGG } = window.AngryFlock;
  FLOCK.forEach(bird => { BIRDS[bird.id] = bird; });
  BIRDS.egg = EGG;

  const clamp = Phaser.Math.Clamp;

  // ---------- 3D view ----------
  // Phaser always runs the physics and keeps its own 2D objects up to date, so either view can take over.
  let view = null;

  function dropView(error) {
    if (error) console.error(error);
    const scene = controller.scene;
    if (view) {
      const old = view;
      view = null;
      scene.game.events.off('postrender', scene.renderView);
      old.dispose();
    }
    ui.playfield.classList.remove('is-3d');
    scene.sys.setVisible(true);
  }

  async function startView(scene) {
    try {
      const { createView } = await import('./view3d.js?v=14');
      view = createView({ canvas: ui.stage, levels: window.AngryLevels, skins: SKINS, reducedMotion: () => reducedMotion.matches, onLost: dropView });
      scene.renderView = (renderer, time, delta) => {
        try {
          view.render(scene, delta);
        } catch (error) {
          dropView(error);
        }
      };
      view.loadLevel(scene.levelIndex);
      view.render(scene, 16);
      scene.game.events.on('postrender', scene.renderView);
      scene.sys.setVisible(false);
      ui.playfield.classList.add('is-3d');
      if (ui.shop.open) controller.renderShop();
    } catch (error) {
      console.warn('3D graphics are unavailable, using 2D.');
      dropView(error);
    }
  }

  // ---------- persistence ----------
  const store = {
    data: { coins: 0, owned: ['classic'], skin: 'classic', birds: [], companion: null, sound: true, levels: {} },
    warned: false,
    load() {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (!saved || typeof saved !== 'object') return;
        const ids = SKINS.map(skin => skin.id);
        const d = this.data;
        if (Number.isFinite(saved.coins) && saved.coins >= 0) d.coins = Math.floor(saved.coins);
        if (Array.isArray(saved.owned)) d.owned = ['classic', ...saved.owned.filter(id => ids.includes(id) && id !== 'classic')];
        if (d.owned.includes(saved.skin)) d.skin = saved.skin;
        if (Array.isArray(saved.birds)) d.birds = FLOCK.map(bird => bird.id).filter(id => saved.birds.includes(id));
        if (d.birds.includes(saved.companion)) d.companion = saved.companion;
        if (typeof saved.sound === 'boolean') d.sound = saved.sound;
        if (saved.levels && typeof saved.levels === 'object') {
          for (let i = 0; i < LEVEL_COUNT; i += 1) {
            const entry = saved.levels[i];
            if (entry && Number.isFinite(entry.stars) && entry.stars >= 1) {
              d.levels[i] = { stars: clamp(Math.floor(entry.stars), 1, 3), best: Number.isFinite(entry.best) ? Math.max(0, Math.floor(entry.best)) : 0 };
            }
          }
        }
      } catch (error) {
        this.warn(error);
      }
    },
    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (error) {
        this.warn(error);
      }
    },
    warn(error) {
      if (this.warned) return;
      this.warned = true;
      notify(`Progress cannot be saved in this browser (${error.name || 'storage error'}). The game still works.`);
    },
    unlocked(index) {
      // The last level is a challenge anyone can try.
      return index === 0 || index === LEVEL_COUNT - 1 || Boolean(this.data.levels[index - 1]);
    },
    firstOpenLevel() {
      for (let i = 0; i < LEVEL_COUNT; i += 1) if (!this.data.levels[i]) return i;
      return LEVEL_COUNT - 1;
    },
  };

  function notify(message) {
    ui.notice.textContent = message;
    ui.notice.hidden = false;
  }

  // ---------- audio ----------
  const audio = {
    ctx: null,
    ensure() {
      if (!store.data.sound) return null;
      try {
        if (!this.ctx) {
          const Context = window.AudioContext || window.webkitAudioContext;
          if (!Context) return null;
          this.ctx = new Context();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      } catch (error) {
        return null;
      }
    },
    tone(ctx, from, to, duration, type, volume, delay = 0) {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    },
    noise(ctx, duration, volume) {
      const length = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.connect(gain).connect(ctx.destination);
      source.start();
    },
    play(name) {
      const ctx = this.ensure();
      if (!ctx) return;
      if (name === 'launch') this.tone(ctx, 220, 620, 0.18, 'triangle', 0.12);
      else if (name === 'ability') this.tone(ctx, 500, 1100, 0.14, 'square', 0.06);
      else if (name === 'thud') { this.noise(ctx, 0.08, 0.1); this.tone(ctx, 140, 60, 0.08, 'sine', 0.12); }
      else if (name === 'break') { this.noise(ctx, 0.18, 0.14); this.tone(ctx, 320, 90, 0.16, 'sawtooth', 0.05); }
      else if (name === 'pig') { this.tone(ctx, 420, 120, 0.22, 'square', 0.08); this.noise(ctx, 0.1, 0.06); }
      else if (name === 'boom') { this.noise(ctx, 0.45, 0.22); this.tone(ctx, 120, 35, 0.4, 'sine', 0.2); }
      else if (name === 'treasure') [784, 988, 1319, 1568, 2093].forEach((f, i) => this.tone(ctx, f, f, 0.16, 'triangle', 0.07, i * 0.06));
      else if (name === 'god') [131, 196, 262, 330, 392, 523, 784].forEach((f, i) => this.tone(ctx, f, f * 1.01, 1.5, 'triangle', 0.05, i * 0.05));
      else if (name === 'void') { this.tone(ctx, 90, 28, 1.5, 'sawtooth', 0.09); this.tone(ctx, 240, 40, 1.4, 'sine', 0.1); this.noise(ctx, 1.3, 0.06); }
      else if (name === 'fire') { this.tone(ctx, 420, 130, 0.16, 'sawtooth', 0.04); this.noise(ctx, 0.14, 0.05); }
      else if (name === 'ice') { this.noise(ctx, 0.12, 0.03); this.tone(ctx, 2100, 1500, 0.09, 'sine', 0.02); }
      else if (name === 'wind') { this.noise(ctx, 0.9, 0.08); this.tone(ctx, 130, 320, 0.9, 'sine', 0.06); }
      else if (name === 'laser') this.tone(ctx, 1700, 420, 0.09, 'square', 0.03);
      else if (name === 'zap') { this.tone(ctx, 1500, 90, 0.2, 'sawtooth', 0.05); this.noise(ctx, 0.12, 0.07); }
      else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => this.tone(ctx, f, f, 0.2, 'square', 0.06, i * 0.12));
      else if (name === 'lose') [392, 330, 262].forEach((f, i) => this.tone(ctx, f, f * 0.97, 0.28, 'triangle', 0.1, i * 0.2));
    },
  };

  // ---------- drawing ----------
  function shade(color, factor) {
    const r = clamp(Math.round(((color >> 16) & 255) * factor), 0, 255);
    const g = clamp(Math.round(((color >> 8) & 255) * factor), 0, 255);
    const b = clamp(Math.round((color & 255) * factor), 0, 255);
    return (r << 16) | (g << 8) | b;
  }

  function withGraphics(scene, key, width, height, draw) {
    if (scene.textures.exists(key)) return key;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    draw(g);
    g.generateTexture(key, width, height);
    g.destroy();
    return key;
  }

  function drawHat(g, hat, cx, cy, r) {
    const top = cy - r * 0.85;
    if (hat === 'cap') {
      g.fillStyle(0x2f6fd0, 1);
      g.beginPath(); g.arc(cx, top + r * 0.35, r * 0.82, Math.PI, 0, false); g.closePath(); g.fillPath();
      g.fillRect(cx - r * 0.2, top + r * 0.3, r * 1.2, r * 0.16);
    } else if (hat === 'headband') {
      g.lineStyle(r * 0.22, 0xffffff, 1);
      g.beginPath(); g.arc(cx, cy, r * 0.82, Math.PI * 1.12, Math.PI * 1.88, false); g.strokePath();
    } else if (hat === 'party') {
      g.fillStyle(0xe63fb5, 1);
      g.fillTriangle(cx - r * 0.45, top + r * 0.2, cx + r * 0.45, top + r * 0.2, cx, top - r * 0.85);
      g.fillStyle(0xffe45c, 1);
      g.fillCircle(cx, top - r * 0.85, r * 0.14);
    } else if (hat === 'shades') {
      g.fillStyle(0x15151a, 1);
      g.fillRect(cx - r * 0.2, cy - r * 0.4, r * 1.15, r * 0.4);
    } else if (hat === 'tophat') {
      g.fillStyle(0x1b1b22, 1);
      g.fillRect(cx - r * 0.5, top - r * 0.75, r, r * 0.85);
      g.fillRect(cx - r * 0.85, top + r * 0.05, r * 1.7, r * 0.2);
      g.fillStyle(0xc63a3a, 1);
      g.fillRect(cx - r * 0.5, top - r * 0.05, r, r * 0.15);
    } else if (hat === 'halo') {
      g.lineStyle(r * 0.14, 0xffe45c, 1);
      g.strokeEllipse(cx, top - r * 0.35, r * 1.1, r * 0.34);
    } else if (hat === 'crown') {
      g.fillStyle(0xffd23d, 1);
      g.fillPoints([
        new Phaser.Geom.Point(cx - r * 0.6, top + r * 0.2), new Phaser.Geom.Point(cx - r * 0.6, top - r * 0.45),
        new Phaser.Geom.Point(cx - r * 0.3, top - r * 0.1), new Phaser.Geom.Point(cx, top - r * 0.6),
        new Phaser.Geom.Point(cx + r * 0.3, top - r * 0.1), new Phaser.Geom.Point(cx + r * 0.6, top - r * 0.45),
        new Phaser.Geom.Point(cx + r * 0.6, top + r * 0.2),
      ], true);
      g.fillStyle(0xd13b3b, 1);
      g.fillCircle(cx, top - r * 0.05, r * 0.1);
    }
  }

  // Flat side view of the 3D costume parts from skins.js.
  const OUTLINES = {
    ball: Array.from({ length: 20 }, (_, i) => [Math.cos(i * 0.314), Math.sin(i * 0.314)]),
    ring: Array.from({ length: 20 }, (_, i) => [Math.cos(i * 0.314) * 1.1, Math.sin(i * 0.314) * 0.14]),
    dome: Array.from({ length: 11 }, (_, i) => [Math.cos(i * 0.314), Math.sin(i * 0.314)]),
    cone: [[-1, -0.5], [1, -0.5], [0, 0.5]],
    tube: [[-1, -0.5], [1, -0.5], [1, 0.5], [-1, 0.5]],
    box: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
    gem: [[-1, 0], [0, -1], [1, 0], [0, 1]],
  };

  function drawCostume(g, parts, cx, cy, r) {
    parts.filter(([shape, position, , , turn]) => position[2] >= 0 && !(shape === 'ring' && turn && turn[2] > 1 && position[1] > 0.3)).sort((a, b) => a[1][2] - b[1][2]).forEach(([shape, [x, y], [width, height], color, turn = [0, 0, 0]]) => {
      // Hoods wrap around the back of the head, so only their top shows from the side.
      if (shape === 'ball' && width >= 0.75 && height >= 0.75) {
        shape = 'dome';
        height = y + height - 0.5;
        y = 0.5;
      }
      const cos = Math.cos(turn[2]);
      const sin = Math.sin(turn[2]);
      g.fillStyle(color, 1);
      g.fillPoints(OUTLINES[shape].map(([px, py]) => new Phaser.Geom.Point(
        cx + (x + px * width * cos - py * height * sin) * r, cy - (y + px * width * sin + py * height * cos) * r,
      )), true);
    });
  }

  // Same forest cast as models3d.js: hoopoe, kingfisher, swallow and eagle-owl.
  const FOREST = {
    red: { body: 0xe39a5c, belly: 0xf8dfc2, wing: 0x2d2a33 },
    blue: { body: 0x0f9ea6, belly: 0xf28b3a, wing: 0x0b6f8c },
    yellow: { body: 0x323c78, belly: 0xfff0da, wing: 0x222a58 },
    black: { body: 0x71506f, belly: 0xdcbd94, wing: 0x4f3650 },
    treasure: { body: 0xffc933, belly: 0xffeeb0, wing: 0xc98a14 },
  };

  function drawBird(g, type, skin, r) {
    const cx = r * 2;
    const cy = r * 2;
    if (type === 'egg') {
      g.fillStyle(EGG.color, 1);
      g.fillEllipse(cx, cy, r * 1.7, r * 2.1);
      return;
    }
    const shopBird = BIRDS[type].look && BIRDS[type];
    const look = shopBird ? shopBird.look : FOREST[type];
    const covered = !skin.open && !['none', 'shades', 'headband', 'halo'].includes(skin.hat);
    g.fillStyle(look.wing, 1);
    if (type === 'yellow') {
      g.fillTriangle(cx - r * 0.7, cy - r * 0.2, cx - r * 1.9, cy - r * 0.45, cx - r * 0.8, cy + r * 0.1);
      g.fillTriangle(cx - r * 0.7, cy, cx - r * 1.9, cy + r * 0.3, cx - r * 0.8, cy + r * 0.3);
    } else {
      g.fillTriangle(cx - r * 0.7, cy - r * 0.2, cx - r * 1.5, cy, cx - r * 0.7, cy + r * 0.3);
    }
    if (type === 'red' && !covered) {
      [-0.5, -0.15, 0.2, 0.55].forEach(tilt => {
        const x = Math.sin(tilt);
        const y = Math.cos(tilt);
        g.lineStyle(r * 0.2, 0xf0843a, 1);
        g.lineBetween(cx + x * r * 0.8, cy - y * r * 0.8, cx + x * r * 1.4, cy - y * r * 1.4);
        g.fillStyle(0x241d22, 1);
        g.fillCircle(cx + x * r * 1.45, cy - y * r * 1.45, r * 0.13);
      });
    } else if (type === 'black' && !covered) {
      g.fillTriangle(cx - r * 0.75, cy - r * 0.6, cx - r * 0.6, cy - r * 1.4, cx - r * 0.1, cy - r * 0.9);
      g.fillTriangle(cx + r * 0.75, cy - r * 0.6, cx + r * 0.65, cy - r * 1.4, cx + r * 0.15, cy - r * 0.9);
    }
    if (type === 'treasure') {
      const [ax, ay] = [cx - r * 0.35, cy];
      [0x2f62ff, 0xe6fbff, 0xff1f4b, 0xe6fbff, 0x12c46b, 0xe6fbff, 0xa844ff].forEach((gem, i) => {
        const angle = Math.PI * (0.5 + i * 0.105);
        const tip = reach => [ax + Math.cos(angle) * r * reach, ay - Math.sin(angle) * r * reach];
        g.lineStyle(r * 0.34, i % 2 ? 0xffe08a : 0xffb822, 1);
        g.lineBetween(ax, ay, ...tip(1.42));
        g.lineStyle(r * 0.12, i % 2 ? 0x7a1fd0 : 0x1236c8, 1);
        g.lineBetween(ax, ay, ...tip(1.2));
        g.fillStyle(0xffe08a, 1);
        g.fillCircle(...tip(1.45), r * 0.2);
        g.fillStyle(gem, 1);
        g.fillCircle(...tip(1.45), r * 0.14);
      });
      for (let i = 0; i < 6; i += 1) {
        const angle = Math.PI * (0.42 + i * 0.12);
        g.lineStyle(r * 0.13, i % 2 ? 0xfff3c4 : 0xffffff, 0.9);
        g.lineBetween(cx - r * 0.2, cy, cx - r * 0.2 + Math.cos(angle) * r * 1.75, cy - Math.sin(angle) * r * 1.85);
      }
      g.fillStyle(0x7a16c4, 1);
      g.fillTriangle(cx - r * 0.4, cy - r * 0.5, cx - r * 1.65, cy + r * 0.95, cx + r * 0.1, cy + r * 0.95);
      g.fillStyle(0xffffff, 1);
      for (let i = 0; i < 7; i += 1) g.fillCircle(cx - r * 1.65 + i * r * 0.29, cy + r * 0.95, r * 0.13);
    }
    g.fillStyle(look.body, 1);
    g.fillCircle(cx, cy, r);
    g.fillStyle(look.belly, 1);
    g.fillEllipse(cx + r * 0.15, cy + r * 0.52, r * 1.25, r * 0.8);
    g.lineStyle(Math.max(1.5, r * 0.08), shade(look.body, 0.55), 1);
    g.strokeCircle(cx, cy, r);
    g.fillStyle(look.wing, 1);
    g.fillEllipse(cx - r * 0.5, cy + r * 0.12, r * 0.95, r * 0.5);
    if (type === 'black') {
      [-0.1, 0.55].forEach(dx => {
        g.fillStyle(0xf0dcbc, 1); g.fillCircle(cx + r * dx, cy - r * 0.2, r * 0.37);
        g.fillStyle(0xffa526, 1); g.fillCircle(cx + r * dx, cy - r * 0.2, r * 0.25);
        g.fillStyle(0x15101a, 1); g.fillCircle(cx + r * (dx + 0.03), cy - r * 0.2, r * 0.12);
      });
      g.fillStyle(0x3a2f35, 1);
      g.fillTriangle(cx + r * 0.12, cy, cx + r * 0.36, cy, cx + r * 0.26, cy + r * 0.32);
    } else {
      const length = { red: 1.85, blue: 1.95, yellow: 1.3, treasure: 1.35 }[type];
      if (shopBird) drawCostume(g, [...shopBird.parts, ...(covered ? [] : shopBird.crest)], cx, cy, r);
      g.fillStyle(0x2f2b33, 1);
      if (length) g.fillTriangle(cx + r * 0.88, cy - r * 0.2, cx + r * length, cy + (type === 'red' ? r * 0.3 : 0), cx + r * 0.9, cy + r * 0.12);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx + r * 0.46, cy - r * 0.25, r * 0.22);
      g.fillStyle(0x14121a, 1);
      g.fillCircle(cx + r * 0.5, cy - r * 0.25, r * 0.15);
    }
    if (type === 'treasure') {
      g.fillStyle(0xfff4c4, 0.9);
      g.fillEllipse(cx - r * 0.3, cy - r * 0.55, r * 0.5, r * 0.22);
      for (let i = 0; i < 9; i += 1) {
        const angle = Math.PI * (0.06 + i * 0.105);
        g.fillStyle(i % 2 ? 0xffe08a : 0xe0921a, 1);
        g.fillCircle(cx + Math.cos(angle) * r * 0.85, cy + r * 0.18 + Math.sin(angle) * r * 0.5, r * 0.11);
      }
      g.fillStyle(0xffe08a, 1);
      g.fillCircle(cx + r * 0.25, cy + r * 0.78, r * 0.27);
      g.fillStyle(0xd8f8ff, 1);
      g.fillTriangle(cx + r * 0.05, cy + r * 0.7, cx + r * 0.45, cy + r * 0.7, cx + r * 0.25, cy + r * 1.02);
      g.fillStyle(0xffc02e, 1);
      g.fillRect(cx - r * 0.75, cy - r * 0.38, r * 1.75, r * 0.1);
      g.fillRect(cx + r * 0.1, cy - r * 0.45, r * 0.86, r * 0.46);
      g.fillStyle(0x1a0f33, 1);
      g.fillRect(cx + r * 0.17, cy - r * 0.38, r * 0.34, r * 0.32);
      g.fillRect(cx + r * 0.57, cy - r * 0.38, r * 0.34, r * 0.32);
      if (!covered && !['halo'].includes(skin.hat)) drawHat(g, 'crown', cx, cy, r);
      g.lineStyle(r * 0.12, 0xfff0a8, 1);
      g.strokeEllipse(cx, cy - r * 1.8, r * 1.3, r * 0.3);
    }
    drawHat(g, skin.hat, cx, cy, r);
    drawCostume(g, skin.parts || [], cx, cy, r);
  }

  function birdTexture(scene, type, skinId, r) {
    const skin = SKINS.find(item => item.id === skinId) || SKINS[0];
    return withGraphics(scene, `bird-${type}-${skin.id}-${r}`, r * 4, r * 4, g => drawBird(g, type, skin, r));
  }

  // Boss parts seen from the front: keep the sides, drop what hangs behind, and leave the eyes and snout clear.
  function frontView(parts) {
    return parts.filter(([, position]) => position[2] > -0.6).map(([shape, [x, y, z], [width, height, depth], color, turn]) => [
      shape, [x, shape === 'dome' ? Math.max(0.45, y) : y, Math.max(0, z)], [width, shape === 'ring' ? Math.min(1, height) : height, depth], color, turn,
    ]);
  }

  function pigTexture(scene, { big, boss, type, shield }, hurt) {
    const kind = BOAR_TYPES[type];
    const { coat, hide } = BOSSES[boss] || kind || {};
    const color = coat ? coat[0] : hide;
    const r = boss ? BOSSES[boss].radius : big ? PIG.bigRadius : PIG.radius;
    // Room for tall boss hats.
    const size = r * (kind ? 6 : boss ? 4.4 : 3);
    return withGraphics(scene, `pig-${boss || type || (big ? 'big' : 'small')}-${hurt ? 'hurt' : 'ok'}${shield ? '-bubble' : ''}`, size, size, g => {
      const c = size / 2;
      const fur = color ? shade(color, hurt ? 0.78 : 1) : hurt ? 0x9b7768 : 0x8a5c3c;
      const dark = 0x4a2f22;
      if (kind && kind.balloons && !hurt) drawCostume(g, kind.balloons.map(([shape, [x, y], ...rest]) => [shape, [x, y, 0], ...rest]), c, c, r);
      g.fillStyle(dark, 1);
      g.fillTriangle(c - r * 0.85, c - r * 0.5, c - r * 0.8, c - r * 1.3, c - r * 0.3, c - r * 0.85);
      g.fillTriangle(c + r * 0.85, c - r * 0.5, c + r * 0.8, c - r * 1.3, c + r * 0.3, c - r * 0.85);
      g.fillTriangle(c - r * 0.2, c - r * 0.9, c, c - r * 1.35, c + r * 0.2, c - r * 0.9);
      g.fillStyle(fur, 1);
      g.fillCircle(c, c, r);
      g.lineStyle(Math.max(1.5, r * 0.08), dark, 1);
      g.strokeCircle(c, c, r);
      [-0.38, 0.38].forEach(dx => {
        g.fillStyle(0xfff3d6, 1);
        g.fillCircle(c + r * dx, c - r * 0.25, r * 0.21);
        g.fillStyle(0x15101a, 1);
        g.fillCircle(c + r * (dx - 0.05), c - r * (hurt ? 0.18 : 0.24), r * 0.1);
        g.fillStyle(0xfff6e0, 1);
        const side = Math.sign(dx);
        g.fillTriangle(c + side * r * 0.3, c + r * 0.55, c + side * r * 0.62, c + r * 0.02, c + side * r * 0.52, c + r * 0.6);
        if (hurt) {
          g.lineStyle(r * 0.1, dark, 1);
          g.lineBetween(c + side * r * 0.18, c - r * 0.62, c + side * r * 0.6, c - r * 0.46);
        }
      });
      g.fillStyle(0xd9a48a, 1);
      g.fillEllipse(c, c + r * 0.3, r * 0.72, r * 0.54);
      g.fillStyle(dark, 1);
      g.fillCircle(c - r * 0.14, c + r * 0.3, r * 0.08);
      g.fillCircle(c + r * 0.14, c + r * 0.3, r * 0.08);
      if (big) {
        g.fillStyle(0x6b4420, 1);
        g.fillRect(c - r * 0.07, c - r * 1.45, r * 0.14, r * 0.3);
        g.fillStyle(0xa9742f, 1);
        g.beginPath(); g.arc(c, c - r * 0.55, r * 0.85, Math.PI, 0, false); g.closePath(); g.fillPath();
        g.fillStyle(0xc08a40, 1);
        g.fillRect(c - r * 0.92, c - r * 0.68, r * 1.84, r * 0.2);
      } else if (kind) {
        drawCostume(g, frontView(kind.parts), c, c, r);
        if (shield) {
          g.fillStyle(0x9ae8ff, 0.28);
          g.fillCircle(c, c, r * 1.42);
          g.lineStyle(2, 0xffffff, 0.9);
          g.strokeCircle(c, c, r * 1.42);
        }
      } else if (boss && BOSSES[boss].parts) {
        drawCostume(g, frontView(BOSSES[boss].parts), c, c, r);
      } else if (boss) {
        const [plate, trim] = { iron: [0x8a94a6, 0xc9922e], crystal: [0x6ae8ff, 0xc88aff], king: [0xffc933, 0xd8322f] }[boss];
        g.fillStyle(plate, 1);
        g.fillRect(c - r * 0.8, c - r * 0.85, r * 1.6, r * 0.32);
        [-0.6, 0, 0.6].forEach(dx => g.fillTriangle(c + r * (dx - 0.22), c - r * 0.8, c + r * (dx + 0.22), c - r * 0.8, c + r * dx, c - r * 1.4));
        g.fillStyle(trim, 1);
        [-0.6, 0, 0.6].forEach(dx => g.fillCircle(c + r * dx, c - r * 0.69, r * 0.1));
      }
    });
  }

  function blockTexture(scene, material, w, h, cracked) {
    return withGraphics(scene, `block-${material}-${w}-${h}-${cracked ? 'c' : 'n'}`, w, h, g => {
      const spec = MATERIALS[material];
      g.fillStyle(spec.color, material === 'glass' ? 0.8 : 1);
      g.fillRect(0, 0, w, h);
      g.lineStyle(3, spec.edge, 1);
      g.strokeRect(1.5, 1.5, w - 3, h - 3);
      if (material === 'wood') {
        g.lineStyle(1, shade(spec.color, 0.75), 1);
        const long = w >= h;
        for (let p = 7; p < (long ? h : w) - 3; p += 7) long ? g.lineBetween(4, p, w - 4, p) : g.lineBetween(p, 4, p, h - 4);
      } else if (material === 'stone') {
        g.fillStyle(shade(spec.color, 0.8), 1);
        for (let i = 0; i < Math.max(3, (w * h) / 350); i += 1) g.fillRect(6 + ((i * 37) % Math.max(1, w - 12)), 5 + ((i * 53) % Math.max(1, h - 10)), 3, 3);
      } else {
        g.lineStyle(2, 0xffffff, 0.8);
        g.lineBetween(w * 0.2, h * 0.85, w * 0.45, h * 0.15);
        g.lineBetween(w * 0.5, h * 0.9, w * 0.62, h * 0.55);
      }
      if (cracked) {
        g.lineStyle(2, 0x2b2b2b, 0.9);
        g.beginPath();
        g.moveTo(w * 0.3, 2); g.lineTo(w * 0.42, h * 0.4); g.lineTo(w * 0.28, h * 0.62); g.lineTo(w * 0.5, h - 2);
        g.strokePath();
      }
    });
  }

  // ---------- scene ----------
  class AngryScene extends Phaser.Scene {
    constructor() {
      super('angry');
      this.state = 'menu';
      this.paused = false;
    }

    create() {
      this.M = Phaser.Physics.Matter.Matter;
      this.items = [];
      this.pigs = [];
      this.blocks = [];
      this.flying = [];
      this.queue = [];
      this.dirty = new Set();
      this.queueIcons = [];
      this.effects = [];
      this.pendingBlasts = [];
      this.pilot = null;
      this.storm = [];
      this.lastThud = 0;
      this.trailClock = 0;
      this.buildBackdrop();
      this.matter.add.rectangle(WORLD.width / 2, WORLD.ground + 40, WORLD.width * 4, 80, { isStatic: true, friction: 1, label: 'ground' });
      this.aim = this.add.graphics().setDepth(7);
      this.shotLayer = this.add.graphics().setDepth(9);
      this.shots = [];
      this.weapon = 0;
      this.matter.world.on('collisionstart', event => this.onCollision(event));
      this.input.on('pointerdown', pointer => this.onDown(pointer));
      this.input.on('pointermove', pointer => this.onMove(pointer));
      this.input.on('pointerup', () => this.onUp());
      this.input.on('pointerupoutside', () => this.onUp());
      this.game.events.on(Phaser.Core.Events.BLUR, () => controller.autoPause());
      controller.sceneReady(this);
    }

    buildBackdrop() {
      const sky = this.add.graphics().setDepth(0);
      sky.fillGradientStyle(0x6ec6ff, 0x6ec6ff, 0xd9f2ff, 0xd9f2ff, 1);
      sky.fillRect(0, 0, WORLD.width, WORLD.ground);
      sky.fillStyle(0x9ad98c, 1);
      sky.fillCircle(260, WORLD.ground + 60, 240);
      sky.fillCircle(700, WORLD.ground + 90, 300);
      sky.fillStyle(0x7cc872, 1);
      sky.fillCircle(520, WORLD.ground + 110, 220);
      sky.fillStyle(0xffffff, 0.9);
      [[120, 90, 1], [420, 60, 0.8], [760, 110, 1.1], [900, 50, 0.7]].forEach(([x, y, s]) => {
        sky.fillCircle(x, y, 24 * s); sky.fillCircle(x + 26 * s, y + 6 * s, 20 * s); sky.fillCircle(x - 26 * s, y + 8 * s, 18 * s);
      });
      const ground = this.add.graphics().setDepth(1);
      ground.fillStyle(0x5f9c3f, 1);
      ground.fillRect(0, WORLD.ground, WORLD.width, 14);
      ground.fillStyle(0x7a5230, 1);
      ground.fillRect(0, WORLD.ground + 14, WORLD.width, WORLD.height - WORLD.ground - 14);
      const sling = this.add.graphics().setDepth(2);
      sling.lineStyle(10, 0x6d4421, 1);
      sling.lineBetween(SLING.x, WORLD.ground, SLING.x, SLING.y + 40);
      sling.lineBetween(SLING.x, SLING.y + 40, SLING.x - 16, SLING.y - 6);
      this.add.graphics().setDepth(8).lineStyle(10, 0x8a5a2d, 1).lineBetween(SLING.x, SLING.y + 40, SLING.x + 16, SLING.y - 6);
    }

    clearLevel() {
      this.tweens.killAll();
      this.items.forEach(item => item.destroy());
      this.flying.forEach(bird => bird.destroy());
      this.queueIcons.forEach(icon => icon.destroy());
      this.effects.forEach(effect => effect.destroy());
      if (this.aimBird) this.aimBird.destroy();
      this.items = [];
      this.pigs = [];
      this.blocks = [];
      this.flying = [];
      this.queueIcons = [];
      this.effects = [];
      this.aimBird = null;
      this.dirty.clear();
      this.dragging = false;
      this.aim.clear();
      this.aimDots = [];
      this.storm = [];
      this.shots = [];
      if (this.shotsDrawn) this.drawShots();
      this.pilot = null;
      controller.showWeapons(false);
      this.setGameSpeed(1);
      if (this.endTimer) this.endTimer.remove(false);
      this.endTimer = null;
    }

    loadLevel(index) {
      this.clearLevel();
      const data = buildLevel(index);
      this.levelIndex = index;
      this.levelName = data.name;
      this.queue = this.flockFor(data.birds);
      this.birdTotal = this.queue.length;
      this.blessed = false;
      this.knockouts = 0;
      controller.showCombo(0);
      this.bonusCoins = 0;
      this.pendingBlasts = [];
      this.score = 0;
      this.pigsTotal = data.pigs.length;
      this.hasBoss = data.pigs.some(pig => pig.boss);
      this.ending = false;
      this.settleTime = 0;
      this.calmTime = 0;
      this.levelHint = data.hint;
      this.health = data.health || 0;
      this.army = data.army || 0;
      data.blocks.forEach(block => this.addBlock(block, data.golden));
      data.pigs.forEach(pig => this.addPig(pig));
      if (view) view.loadLevel(index);
      this.state = 'menu';
      this.paused = false;
      this.scene.resume();
      this.showNextBird();
      this.state = 'menu';
      controller.updateHud(this);
    }

    // A bird chosen in the shop joins every level as an extra first bird.
    flockFor(birds) {
      return store.data.companion ? [store.data.companion, ...birds] : birds.slice();
    }

    addBlock(spec, golden = false) {
      const material = MATERIALS[spec.m];
      const key = blockTexture(this, spec.m, spec.w, spec.h, false);
      const block = this.matter.add.image(spec.x, spec.y, key, undefined, {
        density: material.density, friction: material.friction, restitution: material.restitution, label: 'block',
      });
      block.setDepth(4);
      Object.assign(block, { kind: 'block', material: spec.m, hp: material.hp, maxHp: material.hp, size: [spec.w, spec.h], golden, cracked: false });
      if (golden) block.setTint(0xffd24a);
      this.items.push(block);
      this.blocks.push(block);
    }

    addPig(spec) {
      const kind = BOAR_TYPES[spec.type] || {};
      const key = pigTexture(this, { ...spec, shield: kind.shield }, false);
      const pig = this.matter.add.image(spec.x, spec.y, key, undefined, {
        shape: { type: 'circle', radius: spec.r }, density: PIG.density, friction: kind.friction || 0.6, restitution: kind.restitution || 0.1, label: 'pig',
      });
      pig.setDepth(5);
      const hp = spec.boss ? BOSSES[spec.boss].hp : spec.big ? PIG.bigHp : kind.hp || PIG.hp;
      Object.assign(pig, { kind: 'pig', type: spec.type, shield: Boolean(kind.shield), safe: 0, hp, maxHp: hp, big: spec.big, boss: spec.boss, radius: spec.r, fallFrom: spec.y, cracked: false });
      if (this.health) {
        const strength = spec.divine ? WASTELAND.divine : spec.boss ? WASTELAND.boss : WASTELAND.boar;
        Object.assign(pig, { mighty: true, hp: this.health, maxHp: this.health, ...strength });
      }
      if (spec.divine) {
        Object.assign(pig, { divine: true, tough: true, home: { x: spec.x, y: spec.y }, hover: spec.hover, clock: 0 });
        pig.setFixedRotation();
        if (spec.hover) pig.setIgnoreGravity(true);
      }
      this.items.push(pig);
      this.pigs.push(pig);
    }

    showNextBird() {
      this.queueIcons.forEach(icon => icon.destroy());
      this.queueIcons = [];
      const type = this.queue.shift();
      if (!type) return;
      this.godShot = false;
      const skin = store.data.skin;
      const radius = BIRDS[type].radius;
      this.aimBird = this.add.image(SLING.x, SLING.y, birdTexture(this, type, skin, radius)).setDepth(6);
      Object.assign(this.aimBird, { birdType: type, skinId: skin });
      this.state = 'aiming';
      const spacing = Math.min(34, 170 / this.queue.length);
      this.queue.forEach((next, slot) => {
        const r = BIRDS[next].radius;
        const icon = this.add.image(60 + slot * spacing, WORLD.ground - r, birdTexture(this, next, skin, r)).setDepth(3);
        this.queueIcons.push(Object.assign(icon, { birdType: next, skinId: skin }));
      });
      controller.updateHud(this);
    }

    // Loads the treasure bird in place of the current one, or puts the original back.
    swapTreasure() {
      const bird = this.aimBird;
      if (this.state !== 'aiming' || this.paused || this.ending || !bird) return false;
      if (bird.birdType === 'treasure') {
        bird.birdType = bird.ordinaryType;
      } else {
        bird.ordinaryType = bird.birdType;
        bird.birdType = 'treasure';
        audio.play('god');
        if (view) view.reveal(bird.x, bird.y);
      }
      bird.setTexture(birdTexture(this, bird.birdType, bird.skinId, BIRDS[bird.birdType].radius));
      controller.updateHud(this);
      return true;
    }

    treasureHit(bird, pig) {
      if (!this.flying.includes(bird) || this.ending) return;
      audio.play('treasure');
      if (view) view.treasure(pig.x, pig.y);
      else this.flash(pig.x, pig.y, 120, 0xffd84a);
      this.defeat(pig);
    }

    begin() {
      if (this.state === 'menu') this.state = this.aimBird ? 'aiming' : 'menu';
    }

    onDown(pointer) {
      if (this.paused || this.ending) return;
      if (this.pilot) {
        this.pilot.manual = true;
        this.onMove(pointer);
        return;
      }
      if (this.state === 'aiming' && this.aimBird) {
        if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, this.aimBird.x, this.aimBird.y) < 70) {
          this.dragging = true;
          controller.hideHint();
          this.onMove(pointer);
        }
      } else if (this.state === 'flying') {
        this.useAbility();
      }
    }

    onMove(pointer) {
      if (this.pilot && !this.paused) {
        this.pilot.target = { x: pointer.worldX, y: pointer.worldY };
        return;
      }
      if (!this.dragging || !this.aimBird) return;
      const radius = BIRDS[this.aimBird.birdType].radius;
      let dx = pointer.worldX - SLING.x;
      let dy = pointer.worldY - SLING.y;
      const length = Math.hypot(dx, dy);
      if (length > SLING.maxPull) { dx = (dx / length) * SLING.maxPull; dy = (dy / length) * SLING.maxPull; }
      const y = Math.min(SLING.y + dy, WORLD.ground - radius);
      this.aimBird.setPosition(SLING.x + dx, y);
      this.drawAim();
    }

    drawAim() {
      const bird = this.aimBird;
      const g = this.aim;
      g.clear();
      g.lineStyle(7, 0x3b2314, 1);
      g.lineBetween(SLING.x - 16, SLING.y - 6, bird.x - 6, bird.y);
      g.lineBetween(SLING.x + 16, SLING.y - 6, bird.x - 6, bird.y);
      this.aimDots = [];
      let x = bird.x;
      let y = bird.y;
      let vx = (SLING.x - bird.x) * SLING.power;
      let vy = (SLING.y - bird.y) * SLING.power;
      for (let step = 1; step <= 60; step += 1) {
        vy += GRAVITY_STEP;
        x += vx;
        y += vy;
        if (step % 4 === 0 && step <= 36) {
          g.fillStyle(0xffffff, 1 - step / 48);
          g.fillCircle(x, y, 3.5);
          this.aimDots.push({ x, y });
        }
      }
    }

    onUp() {
      if (this.pilot) {
        Object.assign(this.pilot, { manual: false, shotsLeft: 0, wait: 0 });
        return;
      }
      if (this.paused || this.ending || !this.dragging || !this.aimBird) return;
      this.dragging = false;
      const bird = this.aimBird;
      const dx = SLING.x - bird.x;
      const dy = SLING.y - bird.y;
      this.aim.clear();
      if (Math.hypot(dx, dy) < 22) {
        bird.setPosition(SLING.x, SLING.y);
        return;
      }
      this.launch(bird, dx * SLING.power, dy * SLING.power);
    }

    launch(aimBird, vx, vy) {
      const type = aimBird.birdType;
      const x = aimBird.x;
      const y = aimBird.y;
      aimBird.destroy();
      this.aimBird = null;
      this.flying = [this.spawnBird(type, x, y, vx, vy)];
      this.state = 'flying';
      this.settleTime = 0;
      this.calmTime = 0;
      audio.play('launch');
      controller.hideHint();
      controller.updateHud(this);
      if (type === 'treasure') this.beginPilot(this.flying[0]);
    }

    spawnBird(type, x, y, vx, vy, used = false) {
      const info = BIRDS[type];
      const key = birdTexture(this, type, store.data.skin, info.radius);
      const bird = this.matter.add.image(x, y, key, undefined, {
        shape: { type: 'circle', radius: info.radius }, density: info.density, friction: 0.6, frictionAir: 0, restitution: 0.25,
        collisionFilter: { group: -1 }, label: 'bird',
      });
      bird.setDepth(6);
      bird.setVelocity(vx, vy);
      Object.assign(bird, { kind: 'bird', birdType: type, skinId: store.data.skin, used, age: 0, still: 0 });
      return bird;
    }

    useAbility(lead = this.flying.find(bird => !bird.used && bird.active)) {
      if (!lead) return;
      if (this.pilot && this.pilot.bird === lead) this.endPilot();
      lead.used = true;
      const { x: vx, y: vy } = lead.body.velocity;
      if (view && !['black', 'firebird'].includes(lead.birdType)) view.ability(lead.x, lead.y, lead.birdType === 'blue' ? 0x8fd0ff : 0xffe680);
      if (lead.birdType === 'blue') {
        [-0.24, 0.24].forEach(angle => {
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          this.flying.push(this.spawnBird('blue', lead.x, lead.y, vx * cos - vy * sin, vx * sin + vy * cos, true));
        });
        audio.play('ability');
      } else if (lead.birdType === 'yellow') {
        const speed = Math.hypot(vx, vy) || 1;
        const target = Math.min(BOOST_SPEED, speed * 2.1);
        lead.setVelocity((vx / speed) * target, (vy / speed) * target);
        audio.play('ability');
      } else if (lead.birdType === 'black') {
        this.explode(lead);
      } else if (lead.birdType === 'firebird') {
        this.explode(lead, FIRE_BLAST);
      } else if (lead.birdType === 'treasure') {
        this.treasurePower(lead, vx, vy);
        audio.play('god');
      } else {
        this.shopPower(lead, vx, vy);
        audio.play('ability');
      }
    }

    shopPower(lead, vx, vy) {
      const speed = Math.hypot(vx, vy) || 1;
      if (lead.birdType === 'stork') {
        this.dropEgg(lead, vx, vy);
        lead.setVelocity(vx, vy - 5);
      } else if (lead.birdType === 'woodpecker') {
        lead.drill = DRILL_BLOCKS;
        lead.setVelocity((vx / speed) * 18, (vy / speed) * 18);
      } else if (lead.birdType === 'bullfinch') {
        lead.setScale(2);
        lead.setVelocity(vx, vy);
      } else if (lead.birdType === 'falcon') {
        const dive = this.diveFrom(lead, vx, vy);
        lead.setVelocity(dive.x, dive.y);
      } else if (lead.birdType === 'raven') {
        this.gust(lead);
      }
    }

    // Every power at once with a whole army, and then the Golden Storm.
    treasurePower(lead, vx, vy) {
      this.gust(lead);
      this.dropEgg(lead, vx, vy);
      const prey = this.nearestFirst(this.pigs, lead);
      const dive = this.diveFrom(lead, vx, vy);
      const twins = Array.from({ length: ARMY }, (_, i) => (i < ARMY / 2 ? -1 : 1) * (0.14 + (i % (ARMY / 2)) * 0.14)).map(angle => {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const twin = this.spawnBird('treasure', lead.x, lead.y, 0, 0, true);
        twin.setScale(1.4);
        twin.blast = BLAST;
        twin.heading = { x: dive.x * cos - dive.y * sin, y: dive.x * sin + dive.y * cos };
        this.flying.push(twin);
        return twin;
      });
      lead.setScale(2);
      lead.blast = FIRE_BLAST;
      lead.heading = dive;
      [lead, ...twins].forEach((bird, i) => {
        bird.drill = GOLDEN_DRILL;
        bird.prey = prey[i % prey.length] || null;
        bird.setVelocity(bird.heading.x, bird.heading.y);
      });
      this.blessed = true;
      this.goldenStorm(lead);
    }

    // Turns an ordinary bird in flight into the treasure bird, powers and all.
    ascend(bird) {
      const { x, y } = bird;
      const { x: vx, y: vy } = bird.body.velocity;
      const risen = this.spawnBird('treasure', x, y, vx, vy);
      this.flying = this.flying.map(item => (item === bird ? risen : item));
      bird.destroy();
      if (view) view.reveal(x, y);
      this.beginPilot(risen);
    }

    // From here the treasure bird acts on his own until his powers are used.
    beginPilot(bird) {
      this.godShot = true;
      bird.pilot = true;
      bird.setScale(PILOT.scale);
      bird.setSensor(true);
      bird.setIgnoreGravity(true);
      this.pilot = { bird, target: null, manual: false, cooldown: 0, age: 0, lock: 0, wait: PILOT.travel, power: 1, ready: WEAPONS.map(() => 0), rush: { left: this.health ? this.army : RUSH.total, wait: RUSH.first, mega: this.health > 0 }, start: this.knockouts, hearts: this.rival() ? DUEL.hearts : 0, menace: 1200, turns: 0, shotsLeft: 0, prey: null, spot: null, last: -1, used: WEAPONS.map(() => 0) };
      controller.showHint(this.pilot.hearts ? DUEL_HINT : PILOT_HINT);
      if (this.pilot.hearts) controller.showCombo(this.knockouts, this.pilot.hearts);
      controller.showWeapons(true);
    }

    endPilot() {
      const { bird } = this.pilot;
      this.pilot = null;
      bird.pilot = false;
      bird.setSensor(false);
      bird.setIgnoreGravity(false);
      controller.hideHint();
      controller.showWeapons(false);
    }

    steerPilot(delta) {
      const { pilot } = this;
      if (!pilot) return;
      const { bird } = pilot;
      pilot.age += delta;
      pilot.lock -= delta;
      if (pilot.age > PILOT.hintTime) controller.hideHint();
      const goal = pilot.manual ? pilot.target : this.decide(delta);
      if (goal) {
        const dx = (clamp(goal.x, 20, WORLD.width - 20) - bird.x) * 0.14;
        const dy = (clamp(goal.y, 30, WORLD.ground - 24) - bird.y) * 0.14;
        const slow = Math.min(1, PILOT.speed / (Math.hypot(dx, dy) || 1));
        bird.setVelocity(dx * slow, dy * slow);
        if (!pilot.shotsLeft && !pilot.manual && Math.abs(dx) > 1) bird.setFlipX(dx < 0);
      }
      if (pilot.manual) {
        pilot.cooldown -= delta;
        if (pilot.cooldown <= 0) this.shoot();
      }
      const beaten = this.stepRush(delta);
      this.duel(delta);
      const finished = beaten && !(pilot.manual ? this.items : this.pigs).length;
      if (finished || pilot.age > PILOT.maxTime) this.useAbility(bird);
    }

    // Fires the chosen weapon and, with more power, others alongside it at their own pace.
    shoot() {
      const { pilot } = this;
      pilot.cooldown = WEAPONS[this.weapon].every;
      const count = pilot.power === MAX_POWER ? WEAPONS.length : pilot.power;
      const active = Array.from({ length: count }, (_, i) => (this.weapon + i) % WEAPONS.length);
      active.forEach((index, i) => {
        if (i && pilot.ready[index] > pilot.age) return;
        pilot.ready[index] = pilot.age + WEAPONS[index].every * 2;
        this[WEAPONS[index].fire](pilot.bird);
      });
      controller.markWeapon(this.weapon, active);
    }

    // Boars rain from the sky, then the Mega Boar. True once all of them are defeated.
    stepRush(delta) {
      const { rush } = this.pilot;
      rush.wait -= delta;
      if (rush.left > 0) {
        if (rush.wait <= 0 && this.pigs.length < (this.health ? WASTELAND.most : RUSH.most)) {
          rush.left -= 1;
          rush.wait = RUSH.every;
          if (this.health) {
            this.dropSoldier();
            return false;
          }
          const big = Math.random() < 0.15;
          const type = big || Math.random() < 0.45 ? undefined : this.attackerType();
          this.dropBoar({ x: 400 + Math.random() * 520, y: -40, r: big ? PIG.bigRadius : PIG.radius, big, type });
        }
        return false;
      }
      if (!rush.mega && this.pigs.length < 3) {
        rush.mega = true;
        const mega = this.dropBoar({ x: MEGA.x, y: -150, r: BOSSES.mega.radius, big: false, boss: 'mega' });
        mega.tough = true;
        mega.setFixedRotation();
        this.announce('MEGA BOAR!');
        audio.play('void');
      }
      return rush.mega && !this.pigs.some(standing);
    }

    // Golden boars would pay coins and balloon boars take too long to come down.
    attackerType() {
      const kinds = Object.keys(BOAR_TYPES).filter(id => !BOAR_TYPES[id].coins && !BOAR_TYPES[id].floats);
      return kinds[Math.floor(Math.random() * kinds.length)];
    }

    dropBoar(spec) {
      this.addPig(spec);
      const boar = this.pigs[this.pigs.length - 1];
      boar.rush = true;
      boar.setVelocity(0, 7);
      return boar;
    }

    knockout(item) {
      this.knockouts += 1;
      controller.showCombo(this.knockouts, this.pilot ? this.pilot.hearts : 0);
      if (item.boss === 'mega') {
        this.announce('OBLITERATED!');
        if (view) view.treasure(item.x, item.y);
        this.blastAt(item.x, item.y, FIRE_BLAST);
      }
      const { pilot } = this;
      if (!pilot || pilot.power === MAX_POWER || this.knockouts - pilot.start < pilot.power * RUSH.perLevel) return;
      pilot.power += 1;
      pilot.bird.setScale(PILOT.scale + (pilot.power - 1) * PILOT.growth);
      this.announce(POWER_TITLES[pilot.power]);
      this.sparkleAt(pilot.bird.x, pilot.bird.y, 0xffe07a);
      audio.play('treasure');
    }

    announce(text) {
      if (view) {
        view.announce(text);
        return;
      }
      const label = this.add.text(WORLD.width / 2, 120, text, { fontFamily: 'system-ui, sans-serif', fontStyle: '900', fontSize: '56px', color: '#ffe27a', stroke: '#2a0f4a', strokeThickness: 12 }).setOrigin(0.5).setDepth(11);
      this.effects.push(label);
      this.tweens.add({ targets: label, alpha: 0, delay: 700, duration: 500, onComplete: () => this.dropEffect(label) });
    }

    // His own mind: fly somewhere, fire a burst, move on. Every fourth move he swoops through a target instead.
    decide(delta) {
      const { pilot } = this;
      const { bird } = pilot;
      pilot.wait -= delta;
      if (pilot.wait <= 0 && pilot.shotsLeft > 0) {
        this.shoot();
        pilot.shotsLeft -= 1;
        pilot.wait = pilot.shotsLeft ? pilot.cooldown : PILOT.rest / pilot.power;
      } else if (pilot.wait <= 0) {
        const targets = this.targetsFor(bird);
        if (!targets.length) return null;
        pilot.turns += 1;
        const [target] = targets;
        const swoop = pilot.turns % 4 === 0 && pilot.lock <= 0;
        pilot.prey = swoop ? target : null;
        pilot.wait = swoop ? PILOT.swoop : PILOT.travel / pilot.power;
        if (!swoop) {
          if (pilot.lock <= 0) this.weapon = this.chooseWeapon(targets);
          pilot.used[this.weapon] += 1;
          pilot.last = this.weapon;
          pilot.shotsLeft = WEAPONS[this.weapon].burst;
          const side = pilot.turns % 2 ? -1 : 1;
          pilot.spot = { x: clamp(target.x + side * (170 + Math.random() * 130), 90, WORLD.width - 90), y: 110 + Math.random() * 150 };
        }
      }
      const { prey } = pilot;
      if (prey && standing(prey)) {
        if (!prey.tough) return prey;
        // The Mega Boar is big enough to hide him, so he rams its side instead of its middle.
        const away = Math.atan2(bird.y - prey.y, bird.x - prey.x);
        return { x: prey.x + Math.cos(away) * prey.radius, y: prey.y + Math.sin(away) * prey.radius };
      }
      return pilot.spot && { x: pilot.spot.x, y: pilot.spot.y + Math.sin(pilot.age * 0.006) * 16 };
    }

    // Big weapons for crowds and bosses, and never the same one twice in a row.
    chooseWeapon(targets) {
      const { used, last } = this.pilot;
      const [target] = targets;
      const crowd = targets.filter(item => Phaser.Math.Distance.Between(item.x, item.y, target.x, target.y) < 130).length;
      const boss = this.pigs.some(pig => pig.boss);
      const appeal = {
        fireLaser: 2, fireBall: this.pigs.length > 1 ? 3 : 2, fireIce: crowd > 3 ? 3.5 : 2, fireTornado: crowd > 4 ? 3.5 : 1.5,
        fireMeteor: boss || targets.length > 8 ? 3.5 : 1.5, fireHole: boss || crowd > 5 ? 3.5 : 1,
      };
      const scores = WEAPONS.map(({ fire }, i) => (i === last ? -Infinity : appeal[fire] - used[i] * 1.6 + Math.random() * 2.5));
      return scores.indexOf(Math.max(...scores));
    }

    // ---------- weapons ----------
    // Every weapon aims by itself: the nearest boar first, then the nearest block.
    targetsFor(bird) {
      return [...this.nearestFirst(this.pigs.filter(standing), bird), ...this.nearestFirst(this.blocks.filter(standing), bird)];
    }

    // Turns the bird towards its target and returns where the shot leaves from.
    faceTarget(bird, target) {
      const left = target.x < bird.x;
      bird.setFlipX(left);
      const size = (bird.scaleX || PILOT.scale) / PILOT.scale;
      return { x: bird.x + (left ? -PILOT.eyes.x : PILOT.eyes.x) * size, y: bird.y - PILOT.eyes.y * size };
    }

    // Burns everything along the line.
    fireLaser(bird) {
      const [target] = this.targetsFor(bird);
      if (!target) return;
      const eyes = this.faceTarget(bird, target);
      const angle = Math.atan2(target.y - eyes.y, target.x - eyes.x);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const end = { x: eyes.x + cos * WORLD.width, y: eyes.y + sin * WORLD.width };
      audio.play('laser');
      if (view) view.laser(eyes.x, eyes.y, end.x, end.y, target.x, target.y);
      else this.laserLine(eyes, end);
      this.items.filter(standing).forEach(item => {
        const [dx, dy] = [item.x - eyes.x, item.y - eyes.y];
        if (item === target || (dx * cos + dy * sin > 0 && Math.abs(dy * cos - dx * sin) < PILOT.laserWidth)) this.smash(item);
      });
    }

    // Homing fireballs spread over the three nearest targets.
    fireBall(bird) {
      const targets = this.targetsFor(bird).slice(0, 3);
      if (!targets.length) return;
      const target = targets[this.shots.length % targets.length];
      audio.play('fire');
      this.shots.push({ kind: 'fire', ...this.faceTarget(bird, target), target, age: 0, life: 1600 });
    }

    // Freezes everything in a cone; frozen things shatter a moment later.
    fireIce(bird) {
      const [target] = this.targetsFor(bird).filter(item => !item.frozen);
      if (!target) return;
      const mouth = this.faceTarget(bird, target);
      const aim = Math.atan2(target.y - mouth.y, target.x - mouth.x);
      audio.play('ice');
      if (view) view.frost(mouth.x, mouth.y, target.x, target.y);
      else this.flash(target.x, target.y, 60, 0x9fe0ff);
      this.items.filter(item => standing(item) && !item.frozen).forEach(item => {
        const [dx, dy] = [item.x - mouth.x, item.y - mouth.y];
        const off = Math.atan2(Math.sin(Math.atan2(dy, dx) - aim), Math.cos(Math.atan2(dy, dx) - aim));
        if (item !== target && (Math.hypot(dx, dy) > ICE.reach || Math.abs(off) > ICE.spread)) return;
        item.frozen = true;
        if (!item.tough) this.M.Body.setVelocity(item.body, { x: 0, y: 0 });
        if (!view && !item.tough) item.setTint(0x9fe0ff);
        this.storm.push({ wait: ICE.shatterAfter, run: () => {
          if (!standing(item)) return;
          this.defeat(item);
          item.frozen = false;
          if (!view && item.clearTint) item.clearTint();
        } });
      });
    }

    fireTornado(bird) {
      const [target] = this.targetsFor(bird);
      if (!target) return;
      const { x } = this.faceTarget(bird, target);
      const others = this.shots.filter(shot => shot.kind === 'tornado');
      if (others.length >= TORNADO.most) others[0].age = others[0].life;
      audio.play('wind');
      this.shots.push({ kind: 'tornado', x, y: WORLD.ground, age: 0, life: TORNADO.life });
    }

    fireMeteor(bird) {
      const targets = this.targetsFor(bird).slice(0, 5);
      if (!targets.length) return;
      const target = targets[Math.floor(Math.random() * targets.length)];
      this.faceTarget(bird, target);
      audio.play('fire');
      this.shots.push({ kind: 'meteor', x: target.x - 260, y: -70, from: { x: target.x - 260, y: -70 }, to: { x: target.x, y: target.y }, age: 0, life: METEOR.fall });
    }

    fireHole(bird) {
      const [target] = this.targetsFor(bird);
      if (!target || this.shots.some(shot => shot.kind === 'hole')) return;
      this.faceTarget(bird, target);
      const [x, y] = [target.x, Math.min(target.y - 30, WORLD.ground - 90)];
      audio.play('void');
      if (view) view.blackHole(x, y, HOLE.life / 1000);
      this.shots.push({ kind: 'hole', x, y, age: 0, life: HOLE.life });
    }

    // An explosion that also destroys everything close to its centre.
    impact(x, y, blast) {
      this.blastAt(x, y, blast);
      this.items.filter(standing).forEach(item => {
        if (Phaser.Math.Distance.Between(x, y, item.x, item.y) < blast.radius * 0.75) this.smash(item);
      });
    }

    pull(item, x, y) {
      if (item.tough) return;
      this.M.Sleeping.set(item.body, false);
      this.M.Body.setVelocity(item.body, { x, y });
    }

    stepShots(delta) {
      this.shots.forEach(shot => {
        shot.age += delta;
        const done = shot.age >= shot.life;
        if (shot.kind === 'bolt') {
          this.stepBolt(shot, delta);
        } else if (shot.kind === 'fire') {
          if (!standing(shot.target)) [shot.target] = this.targetsFor(shot);
          if (!shot.target) shot.age = shot.life;
          else {
            const { x, y } = shot.target;
            const distance = Phaser.Math.Distance.Between(shot.x, shot.y, x, y) || 1;
            const step = Math.min(distance, delta * 0.95);
            shot.x += ((x - shot.x) / distance) * step;
            shot.y += ((y - shot.y) / distance) * step;
            if (distance < 34 || done) {
              shot.age = shot.life;
              this.impact(shot.x, shot.y, FIREBALL_BLAST);
            }
          }
        } else if (shot.kind === 'meteor') {
          const k = Math.min(1, shot.age / shot.life);
          shot.x = shot.from.x + (shot.to.x - shot.from.x) * k;
          shot.y = shot.from.y + (shot.to.y - shot.from.y) * k;
          if (done) this.impact(shot.x, shot.y, METEOR.blast);
        } else if (shot.kind === 'tornado') {
          const [next] = this.nearestFirst(this.items.filter(standing), shot);
          if (next) shot.x += clamp(next.x - shot.x, -delta * 0.26, delta * 0.26);
          this.items.filter(item => standing(item) && Math.abs(item.x - shot.x) < TORNADO.reach).forEach(item => {
            item.spun = (item.spun || 0) + delta;
            this.pull(item, Math.sin(shot.age * 0.012 + item.y * 0.03) * 7 + (shot.x - item.x) * 0.05, item.y > 130 ? -6 : 0);
            if (item.spun > TORNADO.smashAfter) this.smash(item);
          });
        } else if (shot.kind === 'hole') {
          this.items.filter(standing).forEach(item => {
            const distance = Phaser.Math.Distance.Between(shot.x, shot.y, item.x, item.y) || 1;
            if (distance < 52) this.smash(item);
            else if (distance < HOLE.reach) this.pull(item, ((shot.x - item.x) / distance) * 11, ((shot.y - item.y) / distance) * 11);
          });
          if (done) this.impact(shot.x, shot.y, METEOR.blast);
        }
      });
      this.shots = this.shots.filter(shot => shot.age < shot.life);
      if (!view) this.drawShots();
    }

    drawShots() {
      if (!this.shots.length && !this.shotsDrawn) return;
      this.shotsDrawn = this.shots.length > 0;
      const g = this.shotLayer;
      g.clear();
      this.shots.forEach(({ kind, x, y, age }) => {
        if (kind === 'tornado') {
          for (let i = 0; i < 9; i += 1) {
            g.lineStyle(9, i % 2 ? 0xe8eef6 : 0xb8c4d4, 0.75);
            g.strokeEllipse(x + Math.sin(age * 0.012 + i) * 9, y - 12 - i * 30, 34 + i * 17, 14 + i * 3);
          }
          return;
        }
        const [outer, inner, size] = { fire: [0xff6a1f, 0xffe27a, 13], meteor: [0xff5a1f, 0x5a3a30, 26], bolt: [0xff2f6a, 0xffd0ff, 12], hole: [0xffc04a, 0x05030f, 44] }[kind];
        g.fillStyle(outer, 0.8);
        g.fillCircle(x, y, size);
        g.fillStyle(inner, 1);
        g.fillCircle(x, y, size * 0.75);
      });
    }

    laserLine(from, to) {
      const line = this.add.graphics().setDepth(9);
      [[12, 0xff4a2a, 0.55], [4, 0xffffff, 1]].forEach(([width, color, alpha]) => line.lineStyle(width, color, alpha).lineBetween(from.x, from.y, to.x, to.y));
      this.effects.push(line);
      this.tweens.add({ targets: line, alpha: 0, duration: 130, onComplete: () => this.dropEffect(line) });
    }

    smash(item) {
      if (item.kind === 'block') this.gild(item);
      this.defeat(item);
    }

    nearestFirst(list, { x, y }) {
      const distance = item => Phaser.Math.Distance.Between(x, y, item.x, item.y);
      return list.slice().sort((a, b) => distance(a) - distance(b));
    }

    // Golden birds curve towards their own boar, then pick another one.
    chase(bird) {
      if (!bird.heading) return;
      if (!bird.prey || !this.pigs.includes(bird.prey)) [bird.prey] = this.nearestFirst(this.pigs, bird);
      if (!bird.prey) return;
      const aim = Math.atan2(bird.prey.y - bird.y, bird.prey.x - bird.x);
      bird.heading.x += (Math.cos(aim) * DIVE_SPEED - bird.heading.x) * 0.14;
      bird.heading.y += (Math.sin(aim) * DIVE_SPEED - bird.heading.y) * 0.14;
      bird.setVelocity(bird.heading.x, bird.heading.y);
    }

    // Everything turns to gold, lightning strikes every boar and diamonds rain down.
    // A giant treasure bird then flies through everything on Judgement Day: a beam of light sweeps everything away, and the Big Bang remakes the world.
    // The steps run from advance(), so pausing the game holds the storm too.
    goldenStorm(bird) {
      this.pigs.forEach(pig => { pig.tough = Boolean(pig.divine); });
      const blocks = this.nearestFirst(this.blocks, bird);
      const after = (wait, run) => this.storm.push({ wait, run });
      const alive = item => item.active && !item.dead;
      if (view) view.storm();
      if (!reducedMotion.matches) {
        this.setGameSpeed(STORM.slowMotion);
        after(STORM.slowFor, () => this.setGameSpeed(1));
      }
      blocks.forEach((block, i) => after(80 + i * 22, () => { if (alive(block)) this.gild(block); }));
      this.nearestFirst(this.pigs, bird).forEach((pig, i) => after(STORM.lightning + i * 140, () => { if (alive(pig)) this.strike(pig); }));
      const middle = this.nearestFirst([...this.blocks, ...this.pigs], bird).map(item => item.x);
      for (let i = 0; i < STORM.diamonds; i += 1) {
        const x = middle.length ? middle[Math.floor(((i + 0.5) / STORM.diamonds) * middle.length)] : 700;
        const y = WORLD.ground - 30 - (i % 3) * 45;
        after(STORM.rain + i * 95, () => this.dropDiamond(x, y));
        after(STORM.rain + i * 95 + STORM.diamondFall, () => this.blastAt(x, y, EGG_BLAST));
      }
      // The giant keeps pace with the beam, so everything bursts just as he reaches it.
      const pace = STORM.judgement / (BEAM.to - BEAM.from);
      if (!reducedMotion.matches) after(STORM.finale - (BEAM.from - GIANT.from) * pace, () => this.summonGiant((GIANT.to - GIANT.from) * pace));
      after(STORM.finale, () => this.sweepLight());
      for (let i = 1; i <= BEAM.steps; i += 1) {
        const reach = i === BEAM.steps ? Infinity : BEAM.from + ((BEAM.to - BEAM.from) * i) / BEAM.steps;
        after(STORM.finale + (STORM.judgement * i) / BEAM.steps, () => {
          this.items.filter(item => alive(item) && item.x < reach).forEach(item => this.defeat(item));
        });
      }
      const centre = middle.length ? middle[Math.floor(middle.length / 2)] : 700;
      const end = STORM.finale + STORM.judgement;
      const heart = [Math.min(centre, 720), WORLD.ground - 250];
      // The black hole moves the whole scenery, so reduced motion goes straight to the explosion.
      if (reducedMotion.matches) {
        after(end, () => this.supernova(...heart));
      } else {
        after(end, () => this.openVoid(...heart));
        after(end + STORM.bigBang, () => this.supernova(...heart));
      }
    }

    summonGiant(time) {
      audio.play('god');
      if (view) {
        view.giant(GIANT.from, GIANT.to, time / 1000);
        return;
      }
      const giant = this.add.image(GIANT.from, WORLD.height / 2, birdTexture(this, 'treasure', 'classic', 110)).setDepth(9);
      this.effects.push(giant);
      this.tweens.add({ targets: giant, x: GIANT.to, duration: time, onComplete: () => this.dropEffect(giant) });
    }

    sweepLight() {
      audio.play('god');
      if (view) {
        view.sweep(BEAM.from, BEAM.to, STORM.judgement / 1000);
        return;
      }
      const light = this.add.rectangle(BEAM.from, WORLD.height / 2, 90, WORLD.height, 0xfff0b0, 0.7).setDepth(9);
      this.effects.push(light);
      this.tweens.add({ targets: light, x: BEAM.to, duration: STORM.judgement, onComplete: () => this.dropEffect(light) });
    }

    // A black hole swallows the scenery; the supernova that follows brings it back.
    openVoid(x, y) {
      audio.play('void');
      if (view) {
        view.openVoid(x, y, STORM.bigBang / 1000);
        return;
      }
      const hole = this.add.circle(x, y, 8, 0x05030f, 1).setStrokeStyle(9, 0xffc04a, 0.9).setDepth(9);
      this.effects.push(hole);
      this.tweens.add({ targets: hole, radius: 120, duration: STORM.bigBang, onComplete: () => this.dropEffect(hole) });
    }

    supernova(x, y) {
      audio.play('boom');
      if (view) view.nova(x, y);
      else [420, 260].forEach(radius => this.flash(x, y, radius, 0xffd84a));
    }

    runStorm(delta) {
      this.storm.forEach(step => { step.wait -= delta; });
      const due = this.storm.filter(step => step.wait <= 0).sort((a, b) => a.wait - b.wait);
      this.storm = this.storm.filter(step => step.wait > 0);
      due.forEach(step => step.run());
    }

    setGameSpeed(value) {
      const { engine } = this.matter.world;
      if (engine) engine.timing.timeScale = value;
    }

    gild(block) {
      block.golden = true;
      if (view) view.gild(block.x, block.y);
      else block.setTint(0xffd24a);
    }

    strike(item) {
      audio.play('zap');
      if (view) view.strike(item.x, item.y);
      else this.lightning(item.x, item.y);
      this.defeat(item);
    }

    lightning(x, y) {
      const bolt = this.add.graphics().setDepth(9);
      [[12, 0xffc02e, 0.6], [4, 0xffffff, 1]].forEach(([width, color, alpha]) => {
        bolt.lineStyle(width, color, alpha);
        bolt.beginPath();
        bolt.moveTo(x + 30, 0);
        for (let i = 1; i < 7; i += 1) bolt.lineTo(x + (i % 2 ? -22 : 24), (y * i) / 7);
        bolt.lineTo(x, y);
        bolt.strokePath();
      });
      this.effects.push(bolt);
      this.tweens.add({ targets: bolt, alpha: 0, duration: 380, onComplete: () => this.dropEffect(bolt) });
    }

    dropDiamond(x, y) {
      if (view) {
        view.diamond(x, y, STORM.diamondFall / 1000);
        return;
      }
      const diamond = this.add.triangle(x - 90, -30, 0, 0, 36, 0, 18, 30, 0xc8f6ff).setDepth(9);
      this.effects.push(diamond);
      this.tweens.add({ targets: diamond, x, y, duration: STORM.diamondFall, onComplete: () => this.dropEffect(diamond) });
    }

    dropEgg(bird, vx, vy) {
      this.flying.push(this.spawnBird('egg', bird.x, bird.y + 14, vx * 0.35, Math.max(6, vy), true));
    }

    // Velocity towards the nearest boar, or the current one when none are left.
    diveFrom(bird, vx, vy) {
      const target = this.pigs.reduce((best, pig) => {
        const distance = Phaser.Math.Distance.Between(bird.x, bird.y, pig.x, pig.y);
        return !best || distance < best.distance ? { pig, distance } : best;
      }, null);
      if (!target) return { x: vx, y: vy };
      const length = target.distance || 1;
      return { x: ((target.pig.x - bird.x) / length) * DIVE_SPEED, y: ((target.pig.y - bird.y) / length) * DIVE_SPEED };
    }

    gust(bird) {
      this.items.forEach(({ x, y, body }) => {
        const distance = Phaser.Math.Distance.Between(bird.x, bird.y, x, y);
        if (x < bird.x - 20 || distance > GUST.reach) return;
        const force = GUST.push * (1 - distance / GUST.reach);
        this.M.Sleeping.set(body, false);
        this.M.Body.setVelocity(body, { x: body.velocity.x + force, y: body.velocity.y - force * 0.25 });
      });
    }

    // A drilling bird breaks a few blocks and keeps most of its speed.
    drillInto(bird, block) {
      bird.drill -= 1;
      bird.keepVelocity = { x: bird.body.velocity.x * 0.85, y: bird.body.velocity.y * 0.85 };
      this.hurt(block, block.maxHp);
    }

    finishImpacts() {
      this.pendingBlasts.splice(0).forEach(bird => { if (this.flying.includes(bird)) this.explode(bird, bird.blast || EGG_BLAST); });
      this.flying.forEach(bird => {
        if (bird.keepVelocity) bird.setVelocity(bird.keepVelocity.x, bird.keepVelocity.y);
        bird.keepVelocity = null;
      });
    }

    explode(bird, blast = BLAST) {
      const { x, y } = bird;
      // Puffed up, the treasure bird can land just short of a boar, so its explosion counts as a hit too.
      if (bird.birdType === 'treasure') {
        this.pigs.forEach(pig => { if (Phaser.Math.Distance.Between(x, y, pig.x, pig.y) < blast.radius + pig.radius) this.treasureHit(bird, pig); });
      }
      this.flying = this.flying.filter(item => item !== bird);
      bird.destroy();
      this.blastAt(x, y, blast);
    }

    blastAt(x, y, blast) {
      audio.play('boom');
      if (view) view.explode(x, y, blast.radius);
      else this.flash(x, y, blast.radius, 0xffb347);
      if (!view && !reducedMotion.matches) this.cameras.main.shake(180, 0.006);
      this.items.slice().forEach(item => {
        const distance = Phaser.Math.Distance.Between(x, y, item.x, item.y);
        if (distance > blast.radius + 20) return;
        const falloff = 1 - Math.min(1, distance / (blast.radius + 20));
        const length = distance || 1;
        const body = item.body;
        if (!item.tough) {
          this.M.Sleeping.set(body, false);
          this.M.Body.setVelocity(body, {
            x: body.velocity.x + ((item.x - x) / length) * blast.push * falloff,
            y: body.velocity.y + ((item.y - y) / length) * blast.push * falloff - 2 * falloff,
          });
        }
        this.hurt(item, blast.damage * falloff);
      });
    }

    flash(x, y, radius, color) {
      const ring = this.add.circle(x, y, 10, color, 0.7).setDepth(9);
      this.effects.push(ring);
      this.tweens.add({ targets: ring, radius, alpha: 0, duration: 320, onComplete: () => this.dropEffect(ring) });
    }

    dropEffect(effect) {
      this.effects = this.effects.filter(item => item !== effect);
      effect.destroy();
    }

    onCollision(event) {
      let loud = 0;
      event.pairs.forEach(({ bodyA, bodyB, collision }) => {
        const a = bodyA.gameObject;
        const b = bodyB.gameObject;
        const rvx = bodyA.velocity.x - bodyB.velocity.x;
        const rvy = bodyA.velocity.y - bodyB.velocity.y;
        const speed = Math.hypot(rvx, rvy);
        if (view && speed > 2.5) {
          const at = (collision && collision.supports && collision.supports[0]) || (a || b);
          [a, b].forEach(object => { if (object) view.impact(object, speed, at.x, at.y); });
        }
        const massA = bodyA.isStatic ? Infinity : bodyA.mass;
        const massB = bodyB.isStatic ? Infinity : bodyB.mass;
        const reduced = Number.isFinite(massA) && Number.isFinite(massB) ? (massA * massB) / (massA + massB) : Math.min(massA, massB);
        const impulse = speed * reduced;
        loud = Math.max(loud, impulse);
        [a, b].forEach(object => {
          if (object && object.kind === 'bird' && !object.pilot) object.body.frictionAir = 0.02;
        });
        [[a, b], [b, a]].forEach(([bird, target]) => {
          if (bird && target && bird.birdType === 'treasure' && target.kind === 'pig') this.treasureHit(bird, target);
          if (bird && target && bird.pilot && target.kind === 'block') this.smash(target);
          const drilling = Boolean(bird && target && bird.drill && target.kind === 'block');
          if (drilling) this.drillInto(bird, target);
          if (bird && !drilling && (bird.birdType === 'egg' || bird.blast)) this.pendingBlasts.push(bird);
        });
        [[a, bodyB], [b, bodyA]].forEach(([target, other]) => {
          if (!target || target.hp === undefined) return;
          const force = target.kind === 'pig' ? Math.min(speed, this.pushOnPig(other)) * reduced : impulse;
          this.hurt(target, (force - DAMAGE.threshold) * DAMAGE.scale);
          if (target.kind === 'pig' && this.crushes(other, target, collision)) {
            if (target.boss) this.hurt(target, CRUSH.bossDamage);
            else this.defeat(target);
          }
        });
      });
      if (loud > 6 && this.time.now - this.lastThud > 90) {
        this.lastThud = this.time.now;
        audio.play('thud');
      }
    }

    // A long log or slab coming down on a boar. Uses the speed where they touch, so toppling posts count too.
    crushes(other, pig, collision) {
      const block = other.gameObject;
      if (!block || block.kind !== 'block' || block.material === 'glass' || Math.max(...block.size) < CRUSH.length) return false;
      const touch = (collision && collision.supports && collision.supports[0]) || pig;
      const falling = other.velocity.y + (other.angularVelocity || 0) * (touch.x - block.x);
      return falling > CRUSH.speed && touch.y < pig.y;
    }

    // Boars survive short drops and are defeated on landing from three times their own height.
    checkFalls() {
      this.pigs.forEach(pig => {
        if (pig.body.velocity.y > 0.5) {
          pig.fallFrom = Math.min(pig.fallFrom, pig.y);
          return;
        }
        if (pig.y - pig.fallFrom >= pig.radius * 2 * FATAL_FALL) this.defeat(pig);
        pig.fallFrom = pig.y;
      });
    }

    // Landing itself does no collision damage: only birds and blocks that move into a boar do.
    pushOnPig(other) {
      const kind = other.gameObject && other.gameObject.kind;
      if (kind === 'bird') return Infinity;
      return kind === 'block' ? Math.hypot(other.velocity.x, other.velocity.y) : 0;
    }

    // Ends an item whatever its health or bubble. Only the Mega Boar can take several of these.
    defeat(item) {
      if (item.mighty || item.tough) {
        if (item.safe > 0) return;
        // A fatal fall or a crushing log costs a mighty boar half its health.
        this.hurt(item, item.mighty ? item.grit / 2 : item.maxHp * MEGA.hit);
        item.safe = MEGA.guard;
        return;
      }
      item.shield = false;
      item.safe = 0;
      this.hurt(item, item.maxHp * 2);
    }

    sparkleAt(x, y, color) {
      if (view) view.ability(x, y, color);
      else this.flash(x, y, 46, color);
    }

    // Balloon boars drift down while their balloons last, and landing never hurts bouncy ones.
    tickBoars(delta) {
      this.pigs.forEach(pig => {
        if (pig.safe > 0) pig.safe -= delta;
        if (pig.rush || pig.tough) pig.fallFrom = pig.y;
        // Nothing pushes the Mega Boar away: he always walks back to his place.
        if (pig.hover) {
          pig.clock += delta;
          this.M.Sleeping.set(pig.body, false);
          this.M.Body.setVelocity(pig.body, {
            x: (pig.home.x + Math.sin(pig.clock * 0.0009) * 75 - pig.x) * 0.1, y: (pig.home.y + Math.sin(pig.clock * 0.0021) * 14 - pig.y) * 0.1,
          });
        } else if (pig.tough) {
          this.M.Body.setVelocity(pig.body, { x: ((pig.home || MEGA).x - pig.x) * 0.08, y: pig.body.velocity.y });
        }
        const kind = BOAR_TYPES[pig.type];
        if (!kind) return;
        if (kind.floats && pig.hp > pig.maxHp * 0.7) {
          const { x, y } = pig.body.velocity;
          if (y > FLOAT_SPEED) this.M.Body.setVelocity(pig.body, { x, y: FLOAT_SPEED });
          pig.fallFrom = pig.y;
        }
        if (kind.restitution) pig.fallFrom = pig.y;
      });
    }

    // Whoever fights the treasure bird: the M Pig, and once he has fallen the Mega Boar.
    rival() {
      const divine = this.pigs.filter(pig => pig.divine && standing(pig));
      return divine.find(pig => pig.boss === 'mpig') || divine[0];
    }

    // After every shot the M Pig recovers a little and calls the next wave of his army.
    mPigTurn() {
      const rival = this.rival();
      if (!rival) return;
      rival.hp = Math.min(rival.maxHp, rival.hp + rival.maxHp * DUEL.heal);
      this.sparkleAt(rival.x, rival.y, 0xff2f6a);
      for (let i = 0; i < WASTELAND.wave && this.army > 0 && this.pigs.length < WASTELAND.most; i += 1) this.dropSoldier(-40 - i * 70);
    }

    // Every tenth soldier of the army is one of the bosses.
    dropSoldier(y = -40) {
      const { guards } = WASTELAND;
      const boss = this.army % 10 === 0 ? guards[(guards.length - this.army / 10) % guards.length] : undefined;
      this.army -= 1;
      const r = boss ? BOSSES[boss].radius : PIG.radius;
      return this.dropBoar({ x: 430 + Math.random() * 470, y: y - r, r, big: false, boss, type: boss || Math.random() < 0.4 ? undefined : this.attackerType() });
    }

    // His bolts bend towards the treasure bird, slowly enough to dodge.
    duel(delta) {
      const { pilot } = this;
      const rival = this.rival();
      if (!rival) return;
      pilot.menace -= delta;
      if (pilot.menace > 0) return;
      const angry = rival.hp < rival.maxHp / 2;
      pilot.menace = angry ? DUEL.angry : DUEL.calm;
      const aim = Math.atan2(pilot.bird.y - rival.y, pilot.bird.x - rival.x);
      (angry ? [-0.3, 0.3] : [0]).forEach(spread => {
        this.shots.push({ kind: 'bolt', x: rival.x, y: rival.y, vx: Math.cos(aim + spread) * DUEL.speed, vy: Math.sin(aim + spread) * DUEL.speed, age: 0, life: 2600 });
      });
      audio.play('laser');
    }

    stepBolt(shot, delta) {
      const { pilot } = this;
      if (!pilot) {
        shot.age = shot.life;
        return;
      }
      const { bird } = pilot;
      const distance = Phaser.Math.Distance.Between(shot.x, shot.y, bird.x, bird.y) || 1;
      const bend = Math.min(1, DUEL.turn * delta);
      shot.vx += (((bird.x - shot.x) / distance) * DUEL.speed - shot.vx) * bend;
      shot.vy += (((bird.y - shot.y) / distance) * DUEL.speed - shot.vy) * bend;
      shot.x += shot.vx * delta;
      shot.y += shot.vy * delta;
      if (distance > DUEL.reach) return;
      shot.age = shot.life;
      pilot.hearts -= 1;
      controller.showCombo(this.knockouts, pilot.hearts);
      this.sparkleAt(bird.x, bird.y, 0xff2f6a);
      audio.play('zap');
      if (pilot.hearts > 0) return;
      this.endPilot();
      bird.used = true;
      // His weapons vanish with him.
      this.shots = [];
      this.announce('M BIRD IS DOWN!');
      this.retireBird(bird);
    }

    // Doctors treat the other boars between shots, but not bosses.
    healBoars() {
      if (!this.pigs.some(pig => (BOAR_TYPES[pig.type] || {}).heals)) return;
      this.pigs.filter(pig => !pig.boss && pig.hp < pig.maxHp).forEach(pig => {
        pig.hp = pig.maxHp;
        if (pig.cracked) pig.setTexture(pigTexture(this, pig, false));
        pig.cracked = false;
        this.sparkleAt(pig.x, pig.y, 0x7aff9a);
      });
    }

    hurt(item, amount) {
      if (!item.active || item.dead || amount <= 0 || item.safe > 0) return;
      if (item.shield) {
        item.shield = false;
        item.safe = BUBBLE_GRACE;
        item.setTexture(pigTexture(this, item, item.cracked));
        this.sparkleAt(item.x, item.y, 0x9ae8ff);
        audio.play('ability');
        return;
      }
      if (item.mighty) {
        // Against divine powers every hit counts the same, however big the explosion.
        const share = this.godShot ? Math.min(amount / item.grit, 1 / item.hits) : amount / item.grit;
        amount = item.maxHp * share;
        if (this.godShot) item.safe = MEGA.guard;
      }
      item.hp -= amount;
      this.dirty.add(item);
    }

    processDirty() {
      this.dirty.forEach(item => {
        if (!item.active || item.dead) return;
        if (item.hp <= 0) {
          this.destroyItem(item);
        } else if (!item.cracked && item.hp < item.maxHp * 0.5) {
          item.cracked = true;
          item.setTexture(item.kind === 'pig' ? pigTexture(this, item, true) : blockTexture(this, item.material, item.size[0], item.size[1], true));
        }
      });
      this.dirty.clear();
    }

    destroyItem(item) {
      item.dead = true;
      const { x, y } = item;
      if (item.kind === 'pig') {
        this.pigs = this.pigs.filter(pig => pig !== item);
        this.addScore(item.boss ? 30000 : item.big ? 10000 : 5000, x, y);
        if (this.pilot || this.blessed) this.knockout(item);
        if (item.boss === 'mpig') this.announce('M PIG DEFEATED!');
        if (!view) this.puff(x, y, 0xc79a6c);
        audio.play('pig');
        const kind = BOAR_TYPES[item.type] || {};
        if (kind.bomb) this.storm.push({ wait: 140, run: () => this.blastAt(x, y, BOMB_BLAST) });
        if (kind.coins) {
          this.bonusCoins += kind.coins;
          audio.play('treasure');
          if (view) view.gild(x, y);
        }
      } else {
        this.blocks = this.blocks.filter(block => block !== item);
        this.addScore(item.material === 'stone' ? 800 : 500, x, y);
        if (!view) this.puff(x, y, MATERIALS[item.material].color);
        audio.play('break');
      }
      this.items = this.items.filter(other => other !== item);
      // Sleeping bodies ignore a missing support, so wake everything that may have rested on this one.
      this.items.forEach(other => this.M.Sleeping.set(other.body, false));
      if (view) view.shatter(item);
      item.destroy();
    }

    addScore(points, x, y) {
      this.score += points;
      controller.updateHud(this);
      if (view) {
        view.score(points, x, y);
        return;
      }
      const label = this.add.text(x, y - 10, `+${points}`, { fontFamily: 'monospace', fontSize: '18px', color: '#fff7d6', stroke: '#2c2c2c', strokeThickness: 4 })
        .setOrigin(0.5).setDepth(10);
      this.effects.push(label);
      this.tweens.add({ targets: label, y: y - 50, alpha: 0, duration: 900, onComplete: () => this.dropEffect(label) });
    }

    puff(x, y, color) {
      for (let i = 0; i < 7; i += 1) {
        const angle = (Math.PI * 2 * i) / 7;
        const piece = this.add.circle(x, y, 4 + (i % 3), color, 1).setDepth(9);
        this.effects.push(piece);
        this.tweens.add({
          targets: piece, x: x + Math.cos(angle) * 34, y: y + Math.sin(angle) * 34, alpha: 0, duration: 450,
          onComplete: () => this.dropEffect(piece),
        });
      }
    }

    retireBird(bird) {
      this.flying = this.flying.filter(item => item !== bird);
      this.effects.push(bird);
      this.tweens.add({ targets: bird, alpha: 0, duration: 300, onComplete: () => this.dropEffect(bird) });
      bird.setSensor(true);
      bird.setStatic(true);
    }

    advance(delta) {
      if (this.state === 'menu' || this.paused) return;
      // A boar pushed fully out of view could not be hit any more, so it counts as defeated.
      this.pigs.forEach(pig => {
        if (pig.x - pig.radius > WORLD.width || pig.x + pig.radius < 0) this.defeat(pig);
      });
      this.runStorm(delta);
      this.flying.forEach(bird => this.chase(bird));
      this.steerPilot(delta);
      this.stepShots(delta);
      this.finishImpacts();
      this.tickBoars(delta);
      this.checkFalls();
      this.processDirty();
      if (!this.ending && !this.pilot && !this.storm.length && this.pigs.length === 0 && ['aiming', 'flying', 'settling'].includes(this.state)) {
        this.ending = true;
        this.dragging = false;
        this.endTimer = this.time.delayedCall(1400, () => this.finish(true));
      }
      if (this.state === 'flying' || this.state === 'settling') {
        this.trailClock += delta;
        this.flying.slice().forEach(bird => {
          bird.age += delta;
          const out = bird.x < -60 || bird.x > WORLD.width + 140 || bird.y > WORLD.height + 120;
          bird.still = bird.age > 800 && bird.body.speed < 0.4 ? bird.still + delta : 0;
          if (!view && this.trailClock > 70 && bird.body.speed > 2) this.addTrail(bird);
          if (!bird.pilot && (out || bird.still > 1200 || bird.age > 9000)) this.retireBird(bird);
        });
        if (this.trailClock > 70) this.trailClock = 0;
        if (this.state === 'flying' && this.flying.length === 0) {
          this.state = 'settling';
          this.settleTime = 0;
          this.calmTime = 0;
        }
        if (this.state === 'settling' && !this.ending && !this.storm.length) {
          this.settleTime += delta;
          const calm = this.items.every(item => item.tough || (item.body.speed < 0.2 && Math.abs(item.body.angularSpeed) < 0.02));
          this.calmTime = calm ? this.calmTime + delta : 0;
          if (this.calmTime > 700 || this.settleTime > 5000) {
            if (this.queue.length) {
              this.healBoars();
              this.mPigTurn();
              this.showNextBird();
            }
            else this.finish(false);
          }
        }
      }
    }

    addTrail(bird) {
      const skin = SKINS.find(item => item.id === store.data.skin) || SKINS[0];
      const dot = this.add.circle(bird.x, bird.y, 3, skin.trail, 0.8).setDepth(3);
      this.effects.push(dot);
      this.tweens.add({ targets: dot, alpha: 0, duration: 700, onComplete: () => this.dropEffect(dot) });
    }

    finish(win) {
      if (this.state === 'won' || this.state === 'lost') return;
      this.ending = true;
      this.state = win ? 'won' : 'lost';
      const birdsLeft = this.queue.length + (this.aimBird ? 1 : 0);
      if (win) this.score += birdsLeft * 10000;
      if (win && this.blessed) this.score *= BLESSED.score;
      audio.play(win ? 'win' : 'lose');
      controller.onResult({
        win, score: this.score, stars: !win ? 0 : this.blessed ? 3 : starsFor(birdsLeft, this.birdTotal), pigs: this.pigsTotal, bonus: this.bonusCoins, blessed: this.blessed, boss: this.hasBoss, level: this.levelIndex,
      });
    }

    update(time, delta) {
      this.advance(Math.min(delta, 50));
    }

    setPaused(value) {
      this.paused = value;
      if (value) this.scene.pause();
      else this.scene.resume();
    }
  }

  // ---------- controller / DOM ----------
  const controller = {
    scene: null,
    level: 0,
    shopTab: 'skins',
    levelPage: 0,
    sceneReady(scene) {
      this.scene = scene;
      ui['shop-open'].disabled = false;
      scene.loadLevel(this.level);
      this.updateWallet();
      if (debugMode) window.angryBird = { scene, controller, store, SKINS, CHAPTERS, dropView, get view() { return view; } };
      this.viewReady = startView(scene);
    },
    showPanel(name) {
      ui.overlay.hidden = name === null;
      ['menu', 'levels', 'result', 'paused'].forEach(panel => { ui[`panel-${panel}`].hidden = panel !== name; });
      if (name) {
        const target = ui[`panel-${name}`].querySelector('button:not([disabled]):not([hidden])');
        if (target) target.focus({ preventScroll: true });
      }
    },
    start(index) {
      this.level = index;
      this.scene.loadLevel(index);
      this.showPanel(null);
      const debut = Object.values(BOAR_TYPES).find(kind => kind.from === index + 1);
      this.showHint(this.scene.levelHint ? this.scene.levelHint : debut ? `New: ${debut.name}! Watch out, ${debut.about}.` : DEFAULT_HINT);
      ui.pause.disabled = false;
      ui.pause.setAttribute('aria-pressed', 'false');
      this.scene.begin();
      if (index === LEVEL_COUNT - 1) this.scene.announce('GOLDEN WASTELAND');
      ui.game.focus({ preventScroll: true });
    },
    buildWeapons() {
      this.weaponButtons = WEAPONS.map(({ name, icon }, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `${name} (${i + 1})`);
        button.setAttribute('aria-pressed', String(i === 0));
        const parts = [['b', String(i + 1)], ['span', icon], ['small', name]].map(([tag, text]) => {
          const part = document.createElement(tag);
          part.textContent = text;
          return part;
        });
        button.append(...parts);
        // Back to the playfield, so Space keeps starting the Golden Storm.
        button.addEventListener('click', () => { this.pickWeapon(i); ui.game.focus({ preventScroll: true }); });
        ui.weapons.append(button);
        return button;
      });
    },
    showCombo(count, hearts = 0) {
      ui.combo.hidden = !count && !hearts;
      ui.combo.textContent = `${count} KO${hearts ? `\n${'\u2764\uFE0F'.repeat(hearts)}` : ''}`;
      // Restarts the pop animation.
      if (ui.combo.getAnimations) ui.combo.getAnimations().forEach(animation => { animation.currentTime = 0; animation.play(); });
    },
    showWeapons(shown) { ui.weapons.hidden = !shown; },
    // A weapon the player picks is used for a few seconds before he chooses again.
    pickWeapon(index) {
      const { pilot } = this.scene;
      if (pilot) Object.assign(pilot, { lock: PILOT.lock, cooldown: 0, wait: 0, shotsLeft: 0 });
      this.markWeapon(index);
    },
    markWeapon(index, active = [index]) {
      this.scene.weapon = index;
      this.weaponButtons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === index));
        button.className = active.includes(i) ? 'active' : '';
      });
    },
    showHint(text) {
      ui.hint.textContent = text;
      ui.hint.hidden = false;
    },
    hideHint() { ui.hint.hidden = true; },
    updateHud(scene) {
      ui.levelname.textContent = `${scene.levelIndex + 1}. ${scene.levelName}`;
      ui.score.textContent = scene.score.toLocaleString('en-GB');
      const left = scene.queue.length + (scene.aimBird ? 1 : 0) + scene.flying.length;
      ui.birdsleft.textContent = String(left);
    },
    updateWallet() {
      ui.wallet.textContent = store.data.coins;
      ui['shop-wallet'].textContent = store.data.coins;
    },
    onResult(result) {
      const record = store.data.levels[result.level];
      let coins = 0;
      if (result.win) {
        const first = !record;
        coins = result.pigs * 4 + result.stars * 5 + (first ? 10 : 0) + (first && result.boss ? BOSS_COINS : 0) + (result.bonus || 0);
        if (result.blessed) coins *= BLESSED.coins;
        store.data.coins += coins;
        store.data.levels[result.level] = {
          stars: Math.max(record ? record.stars : 0, result.stars), best: Math.max(record ? record.best : 0, result.score),
        };
        store.save();
        this.updateWallet();
      }
      ui['result-title'].textContent = result.win && result.level === LEVEL_COUNT - 1 ? 'You conquered the Golden Wasteland!' : result.win ? 'Level cleared!' : 'The boars survived';
      ui['result-stars'].textContent = '';
      for (let i = 0; result.win && i < 3; i += 1) {
        const star = document.createElement('span');
        star.className = i < result.stars ? 'star earned' : 'star';
        star.textContent = '\u2605';
        ui['result-stars'].append(star);
      }
      ui['result-stars'].setAttribute('aria-label', `${result.stars} of 3 stars`);
      ui['result-detail'].textContent = result.win ? `Score ${result.score.toLocaleString('en-GB')} · +${coins} coins` : 'Out of birds. Try a different angle or bird.';
      ui['result-next'].hidden = !(result.win && result.level < LEVEL_COUNT - 1);
      ui.pause.disabled = true;
      this.hideHint();
      this.showPanel('result');
      this.level = result.level;
    },
    // One page holds the 50 levels up to and including a boss.
    showLevelPage(page) {
      const pages = Math.ceil(LEVEL_COUNT / LEVELS_PER_PAGE);
      this.levelPage = clamp(page, 0, pages - 1);
      const first = this.levelPage * LEVELS_PER_PAGE;
      const last = Math.min(LEVEL_COUNT, first + LEVELS_PER_PAGE);
      const nextLevel = store.firstOpenLevel();
      ui['levels-title'].textContent = `Levels ${first + 1}\u2013${last}`;
      ui['levels-prev'].disabled = this.levelPage === 0;
      ui['levels-next'].disabled = this.levelPage === pages - 1;
      ui.wasteland.hidden = this.levelPage === pages - 1;
      ui['level-grid'].textContent = '';
      this.nextLevelButton = null;
      for (let i = first; i < last; i += 1) {
        // The last entry belongs to the last level only.
        const [chapter, light, dark] = i === LEVEL_COUNT - 1 ? CHAPTERS[CHAPTERS.length - 1] : CHAPTERS[Math.floor(i / LEVELS_PER_CHAPTER) % (CHAPTERS.length - 1)];
        const finale = i === LEVEL_COUNT - 1;
        if (i % LEVELS_PER_CHAPTER === 0) {
          const heading = document.createElement('h3');
          heading.className = 'chapter';
          heading.textContent = chapter;
          ui['level-grid'].append(heading);
        }
        const button = document.createElement('button');
        const entry = store.data.levels[i];
        const boss = (i + 1) % LEVELS_PER_BOSS === 0;
        button.type = 'button';
        button.className = finale ? 'level-btn boss finale' : boss ? 'level-btn boss' : 'level-btn';
        button.setAttribute('style', `background-image: linear-gradient(${light}, ${dark})`);
        button.disabled = !store.unlocked(i);
        button.setAttribute('aria-label', `Level ${i + 1}${finale ? ', Golden Wasteland' : ''}${boss ? ', boss' : ''}${button.disabled ? ', locked' : `, ${entry ? entry.stars : 0} stars`}`);
        const number = document.createElement('b');
        number.textContent = finale ? `\u{1F451} ${i + 1} \u00B7 GOLDEN WASTELAND` : boss ? `\u{1F451} ${i + 1}` : String(i + 1);
        const stars = document.createElement('span');
        stars.setAttribute('aria-hidden', 'true');
        stars.textContent = button.disabled ? '\u{1F512}' : '\u2605'.repeat(entry ? entry.stars : 0) + '\u2606'.repeat(3 - (entry ? entry.stars : 0));
        button.append(number, stars);
        button.addEventListener('click', () => this.start(i));
        ui['level-grid'].append(button);
        if (i === nextLevel) this.nextLevelButton = button;
      }
    },
    turnLevelPage(step) {
      this.showLevelPage(this.levelPage + step);
      const [used, other] = step > 0 ? ['levels-next', 'levels-prev'] : ['levels-prev', 'levels-next'];
      ui[ui[used].disabled ? other : used].focus({ preventScroll: true });
      ui.overlay.scrollTop = 0;
    },
    openLevels() {
      this.showLevelPage(Math.floor(store.firstOpenLevel() / LEVELS_PER_PAGE));
      this.showPanel('levels');
      this.nextLevelButton.focus({ preventScroll: true });
      this.nextLevelButton.scrollIntoView({ block: 'center' });
    },
    levelsFromPause() {
      const scene = this.scene;
      scene.state = 'menu';
      scene.dragging = false;
      if (scene.endTimer) scene.endTimer.remove(false);
      scene.endTimer = null;
      ui.pause.disabled = true;
      ui.pause.setAttribute('aria-pressed', 'false');
      this.hideHint();
      this.openLevels();
    },
    togglePause() {
      const scene = this.scene;
      if (!scene || !['aiming', 'flying', 'settling'].includes(scene.state)) return;
      if (scene.paused) {
        scene.setPaused(false);
        this.showPanel(null);
      } else {
        scene.setPaused(true);
        this.showPanel('paused');
      }
      ui.pause.setAttribute('aria-pressed', String(scene.paused));
    },
    autoPause() {
      if (this.scene && !this.scene.paused && ['aiming', 'flying', 'settling'].includes(this.scene.state)) this.togglePause();
    },
    restart() {
      if (!this.scene || this.scene.state === 'menu') return;
      this.scene.setPaused(false);
      ui.pause.setAttribute('aria-pressed', 'false');
      this.start(this.scene.levelIndex);
    },
    toggleTreasure() {
      const scene = this.scene;
      if (!scene || scene.paused || !ui.overlay.hidden) return;
      const flying = scene.state === 'flying' && scene.flying.find(bird => bird.birdType === 'treasure' && !bird.used);
      const mortal = scene.state === 'flying' && !scene.ending && !scene.storm.length && scene.flying.find(bird => !['treasure', 'egg'].includes(bird.birdType));
      if (flying) scene.useAbility(flying);
      else if (mortal) scene.ascend(mortal);
      else scene.swapTreasure();
    },
    toggleSound() {
      store.data.sound = !store.data.sound;
      store.save();
      ui.sound.setAttribute('aria-pressed', String(store.data.sound));
      if (store.data.sound) audio.play('ability');
    },
    openShop() {
      if (!this.scene || ui.shop.open) return;
      this.wasPaused = this.scene.paused;
      if (!this.scene.paused && ['aiming', 'flying', 'settling'].includes(this.scene.state)) {
        this.scene.setPaused(true);
        this.shopPaused = true;
      }
      this.renderShop();
      ui.shop.showModal();
    },
    renderShop(status = '') {
      const scroll = ui['shop-grid'].scrollTop;
      ui['shop-grid'].textContent = '';
      ui['shop-status'].textContent = status;
      this.updateWallet();
      ui['tab-skins'].setAttribute('aria-pressed', String(this.shopTab === 'skins'));
      ui['tab-birds'].setAttribute('aria-pressed', String(this.shopTab === 'birds'));
      if (this.shopTab === 'birds') {
        FLOCK.forEach(bird => {
          const active = store.data.companion === bird.id;
          this.addShopCard({
            name: bird.name, note: bird.power, price: bird.price, owned: store.data.birds.includes(bird.id), active, type: bird.id, skinId: 'classic',
            label: active ? 'Send home' : 'Take along', choose: () => this.chooseBird(bird),
          });
        });
      } else {
        SKINS.forEach(skin => {
          const active = store.data.skin === skin.id;
          this.addShopCard({
            name: skin.name, price: skin.price, owned: store.data.owned.includes(skin.id), active, type: 'red', skinId: skin.id,
            label: active ? 'Equipped' : 'Equip', locked: active, choose: () => this.chooseSkin(skin),
          });
        });
      }
      ui['shop-grid'].scrollTop = scroll;
    },
    addShopCard({ name, note, price, owned, active, type, skinId, label, locked, choose }) {
      const card = document.createElement('div');
      card.className = `skin-card${active ? ' selected' : ''}`;
      const canvas = document.createElement('canvas');
      canvas.width = view ? 256 : 96;
      canvas.height = canvas.width;
      canvas.setAttribute('aria-hidden', 'true');
      if (view) {
        view.drawSkin(canvas, skinId, type);
      } else {
        const key = birdTexture(this.scene, type, skinId, 24);
        canvas.getContext('2d').drawImage(this.scene.textures.get(key).getSourceImage(), 0, 0, 96, 96);
      }
      const title = document.createElement('h3');
      title.textContent = name;
      card.append(canvas, title);
      if (note) {
        const text = document.createElement('p');
        text.className = 'bird-power';
        text.textContent = note;
        card.append(text);
      }
      const cost = document.createElement('div');
      cost.className = 'skin-price';
      cost.textContent = owned ? 'Owned' : `${price} coins`;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = owned ? label : 'Buy';
      button.setAttribute('aria-label', `${button.textContent}: ${name}`);
      button.disabled = Boolean(locked) || (!owned && store.data.coins < price);
      button.addEventListener('click', choose);
      card.append(cost, button);
      ui['shop-grid'].append(card);
    },
    showShopTab(tab) {
      this.shopTab = tab;
      ui['shop-grid'].scrollTop = 0;
      this.renderShop();
    },
    chooseBird(bird) {
      const data = store.data;
      const bought = !data.birds.includes(bird.id);
      if (bought) {
        if (data.coins < bird.price) return;
        data.coins -= bird.price;
        data.birds.push(bird.id);
      }
      data.companion = !bought && data.companion === bird.id ? null : bird.id;
      store.save();
      this.renderShop(data.companion ? `${bird.name} joins you as an extra bird from the next level or restart.` : `${bird.name} is resting.`);
    },
    chooseSkin(skin) {
      const data = store.data;
      if (!data.owned.includes(skin.id)) {
        if (data.coins < skin.price) return;
        data.coins -= skin.price;
        data.owned.push(skin.id);
      }
      data.skin = skin.id;
      store.save();
      const scene = this.scene;
      if (scene.aimBird) {
        const type = scene.aimBird.birdType;
        scene.aimBird.setTexture(birdTexture(scene, type, skin.id, BIRDS[type].radius));
        scene.aimBird.skinId = skin.id;
      }
      this.renderShop(`${skin.name} equipped.`);
    },
    closeShop() {
      if (this.shopPaused) {
        this.shopPaused = false;
        if (!this.wasPaused) {
          this.scene.setPaused(false);
        }
      }
    },
  };

  function wire() {
    controller.buildWeapons();
    ui.play.addEventListener('click', () => controller.start(controller.level));
    ui['open-levels'].addEventListener('click', () => controller.openLevels());
    ui.wasteland.addEventListener('click', () => controller.start(LEVEL_COUNT - 1));
    ui['levels-prev'].addEventListener('click', () => controller.turnLevelPage(-1));
    ui['levels-next'].addEventListener('click', () => controller.turnLevelPage(1));
    ui['levels-back'].addEventListener('click', () => controller.showPanel('menu'));
    ui['result-next'].addEventListener('click', () => controller.start(controller.level + 1));
    ui['result-retry'].addEventListener('click', () => controller.start(controller.level));
    ui['result-levels'].addEventListener('click', () => controller.openLevels());
    ui.resume.addEventListener('click', () => controller.togglePause());
    ui['paused-levels'].addEventListener('click', () => controller.levelsFromPause());
    ui.pause.addEventListener('click', () => { controller.togglePause(); ui.pause.blur(); });
    ui.restart.addEventListener('click', () => { controller.restart(); ui.restart.blur(); });
    ui.sound.addEventListener('click', () => { controller.toggleSound(); ui.sound.blur(); });
    ui['shop-open'].addEventListener('click', () => controller.openShop());
    ui['tab-skins'].addEventListener('click', () => controller.showShopTab('skins'));
    ui['tab-birds'].addEventListener('click', () => controller.showShopTab('birds'));
    ui['shop-close'].addEventListener('click', () => ui.shop.close());
    ui.shop.addEventListener('close', () => controller.closeShop());
    ui.shop.addEventListener('click', event => { if (event.target === ui.shop) ui.shop.close(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) controller.autoPause(); });
    document.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (ui.shop.open) return;
      const key = event.key.toLowerCase();
      const scene = controller.scene;
      const gameplayKey = key.startsWith('arrow') || key === ' ';
      if (gameplayKey && scene && !scene.paused && !scene.ending && ui.overlay.hidden &&
          !event.target.closest('button, a, input, select, textarea, [contenteditable="true"]')) {
        if (scene.state === 'aiming' && scene.aimBird && key.startsWith('arrow')) {
          event.preventDefault();
          scene.dragging = true;
          const dx = key === 'arrowleft' ? -8 : key === 'arrowright' ? 8 : 0;
          const dy = key === 'arrowup' ? -8 : key === 'arrowdown' ? 8 : 0;
          scene.onMove({ worldX: scene.aimBird.x + dx, worldY: scene.aimBird.y + dy });
        } else if (scene.pilot && key.startsWith('arrow')) {
          event.preventDefault();
        } else if (key === ' ' && ['aiming', 'flying'].includes(scene.state)) {
          event.preventDefault();
          if (!event.repeat) {
            if (scene.state === 'aiming') scene.onUp();
            else scene.useAbility();
          }
        }
      } else if (key === 'p') controller.togglePause();
      else if (scene && scene.pilot && WEAPONS[Number(key) - 1]) controller.pickWeapon(Number(key) - 1);
      else if (key === 'm') { if (!event.repeat) controller.toggleTreasure(); }
      else if (key === 's') controller.toggleSound();
      else if (key === 'b') controller.openShop();
      else if (key === 'r') controller.restart();
      else if (key === 'h' || key === 'escape') window.location.href = '../index.html';
    });
    ui.sound.setAttribute('aria-pressed', String(store.data.sound));
  }

  store.load();
  wire();
  const asked = Number(new URLSearchParams(location.search).get('level')) - 1;
  controller.level = Number.isInteger(asked) && asked >= 0 && asked < LEVEL_COUNT && store.unlocked(asked) ? asked : store.firstOpenLevel();
  ui.pause.disabled = true;
  ui['shop-open'].disabled = true;
  controller.showPanel('menu');

  try {
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      width: WORLD.width,
      height: WORLD.height,
      backgroundColor: '#6ec6ff',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'matter', matter: { gravity: { y: 1 }, positionIterations: 8, velocityIterations: 6, enableSleeping: true } },
      scene: AngryScene,
    });
    game.events.once(Phaser.Core.Events.READY, () => { ui.fatal.hidden = true; });
  } catch (error) {
    fatal(error);
  }
})();
