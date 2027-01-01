import { createMatch, step, neutralInput, activeWorm } from '#sim/match';
import { createAI } from '#sim/ai';
import { RECIPE_IDS } from '#sim/mapgen';
import { DT } from '#sim/constants';
import { ARSENALS, WEAPONS } from '#sim/weapons';
import { WORLDS, levelById, levelConfig } from '#sim/levels';
import { applyResult, evaluate, nextLevel, resumeLevel } from '#sim/campaign';
import { loadProfile, saveProfile } from '#sim/save';
import { PALETTES, buy, equip } from '#sim/wardrobe';
import { createAudio } from '#ui/audio';
import { createHud } from '#ui/hud';
import { createInput } from '#ui/input';
import { createScreens } from '#ui/screens';

const $ = id => document.getElementById(id);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

const game = {
  match: null, config: null, ais: [], accumulator: 0, paused: false, screen: 'menu', panel: 'menu', cameraMode: 'follow',
  attract: false, attractTimer: 0, view: null, lastTime: 0, lastTurn: -1, level: null, nextId: null, frames: 0, frameTime: 0,
  reach: 200, prevCharge: false,
};
const audio = createAudio();

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let profile = loadProfile(browserStorage());
function updateProfile(next) {
  profile = next;
  const saved = saveProfile(browserStorage(), profile);
  $('save-note').textContent = saved ? 'Progress is saved on this device.' : 'This browser blocks saving, so progress lasts until you close the page.';
}

const reducedMotion = () => profile.settings.motion === 'reduced' || (profile.settings.motion === 'auto' && motion.matches);

function fatal(error) {
  console.error(error);
  $('fatal').hidden = false;
  $('overlay').hidden = true;
}

const PANELS = ['menu', 'campaign', 'briefing', 'skirmish', 'wardrobe', 'settings', 'paused', 'result'];
const FOCUS = {
  menu: 'menu-campaign', campaign: 'campaign-title', briefing: 'briefing-start', skirmish: 'play-computer', wardrobe: 'wardrobe-title',
  settings: 'settings-title', paused: 'resume', result: 'result-title',
};

function showPanel(name) {
  $('overlay').hidden = !name;
  for (const id of PANELS) $(`panel-${id}`).hidden = id !== name;
  game.panel = name;
  if (name) $(FOCUS[name])?.focus({ preventScroll: true });
}

const isHumanTurn = () => {
  const m = game.match;
  return Boolean(m && !game.attract && !game.paused && !m.result && m.teams[m.turn.team]?.controller === 'human');
};
const isAiming = () => isHumanTurn() && game.match.turn.phase === 'aiming';

const hud = createHud($('hud'), {
  onSelect: id => { if (isAiming()) pendingSelect = id; },
});
let pendingSelect = null;

function cycleWeapon(direction) {
  if (!isAiming()) return null;
  const list = hud.slots(game.match);
  const index = list.indexOf(game.match.turn.weapon);
  return list[(index + direction + list.length) % list.length] ?? null;
}

function selectSlot(index) {
  return isAiming() ? hud.slots(game.match)[index] ?? null : null;
}

// Where a keyboard player's marker sits: along the aim, `game.reach` units from the wormling.
function keyboardTarget() {
  const m = game.match;
  const w = activeWorm(m);
  if (!w) return null;
  const angle = (w.aim * Math.PI) / 180;
  const reach = Math.min(game.reach, WEAPONS[m.turn.weapon].reach ?? 9999);
  const x = Math.max(8, Math.min(m.terrain.w - 8, w.x + w.facing * Math.cos(angle) * reach));
  return { x, y: Math.min(m.waterY - 8, w.y - Math.sin(angle) * reach) };
}
const targeting = () => isAiming() && WEAPONS[game.match.turn.weapon].mode === 'target';

function getAim(px, py) {
  if (!isAiming() || !game.view) return null;
  const spot = game.view.pick(px, py);
  const w = activeWorm(game.match);
  if (!spot || !w) return null;
  const dx = spot.x - w.x;
  const dy = spot.y - w.y;
  if (Math.hypot(dx, dy) < 8) return null;
  return { angle: clamp((Math.atan2(-dy, Math.abs(dx)) * 180) / Math.PI, -90, 90), face: Math.abs(dx) > 8 ? Math.sign(dx) : 0 };
}

function command(name, arg) {
  switch (name) {
    case 'pause': togglePause(); break;
    case 'restart': if (game.config && !game.attract) startMatch(game.config); break;
    case 'sound': toggleSound(); break;
    case 'camera': cycleCamera(); break;
    case 'pan': {
      if (!game.view?.rig || game.attract) break;
      const rig = game.view.rig;
      const scale = rig.state.height / ($('stage').clientHeight || 600);
      if (arg.mode === 'orbit') rig.orbit(-arg.dx * 0.004, arg.dy * 0.003);
      else {
        game.cameraMode = 'free';
        syncCameraButton();
        rig.pan(-arg.dx * scale, arg.dy * scale);
      }
      break;
    }
    case 'zoom': game.view?.rig.zoom(arg.factor); game.cameraMode = 'free'; syncCameraButton(); break;
    default:
  }
}

const input = createInput({
  canvas: $('stage'), controls: $('controls'), pickWorld: (x, y) => game.view?.pick(x, y) ?? null,
  getAim, command, cycleWeapon, selectSlot,
});

function syncSoundButton() {
  const on = profile.settings.sound;
  $('sound').setAttribute('aria-pressed', String(on));
  $('sound').title = `Sound: ${on ? 'on' : 'off'} (S)`;
}

function toggleSound() {
  gestured = true;
  const on = audio.setEnabled(!profile.settings.sound);
  updateProfile({ ...profile, settings: { ...profile.settings, sound: on } });
  syncSoundButton();
  if (on) audio.play('click');
}

const QUALITY_LEVEL = { high: 0, medium: 2, low: 4 };
let gestured = false;
function applySettings() {
  const s = profile.settings;
  if (gestured) audio.setEnabled(s.sound);
  syncSoundButton();
  game.view?.setAuto(s.quality === 'auto');
  if (s.quality !== 'auto') game.view?.setQuality(QUALITY_LEVEL[s.quality]);
  $('controls').classList.toggle('forced', s.touch === 'on');
  $('controls').classList.toggle('off', s.touch === 'off');
  if (!s.fps) hud.fps(null);
}

function changeSetting(key, value) {
  updateProfile({ ...profile, settings: { ...profile.settings, [key]: value } });
  applySettings();
}

const CAMERA_LABELS = { follow: 'Camera: follow', overview: 'Camera: overview', free: 'Camera: free' };
function syncCameraButton() {
  $('camera').title = `${CAMERA_LABELS[game.cameraMode]} (C)`;
  $('camera').setAttribute('aria-label', CAMERA_LABELS[game.cameraMode]);
  $('camera').dataset.mode = game.cameraMode;
}
function cycleCamera() {
  if (game.attract) return;
  const order = ['follow', 'overview', 'free'];
  game.cameraMode = order[(order.indexOf(game.cameraMode) + 1) % order.length];
  if (game.cameraMode === 'follow') game.view?.rig.resetOrbit();
  syncCameraButton();
  hud.banner(CAMERA_LABELS[game.cameraMode], 900);
}

function togglePause(force) {
  if (!game.match || game.attract || game.match.result) return;
  const next = typeof force === 'boolean' ? force : !game.paused;
  if (next === game.paused) return;
  game.paused = next;
  input.setEnabled(!next);
  $('pause').setAttribute('aria-label', next ? 'Resume' : 'Pause');
  showPanel(next ? 'paused' : null);
  if (!next) $('playfield').focus?.();
}

const screens = createScreens({
  level: id => openBriefing(id),
  buy: (kind, id) => {
    const next = buy(profile, kind, id);
    if (!next) return;
    updateProfile(next);
    audio.play('click');
    screens.wardrobe(profile);
  },
  equip: (kind, id) => {
    const next = equip(profile, kind, id);
    if (!next) return;
    updateProfile(next);
    screens.wardrobe(profile);
  },
  setting: changeSetting,
});

const WORLD_IDS = WORLDS.map(w => w.theme);

function skirmishConfig(kind) {
  const query = new URLSearchParams(location.search);
  const worldPick = query.get('theme') ?? $('world').value;
  const theme = worldPick === 'random' ? WORLD_IDS[Math.floor(Math.random() * WORLD_IDS.length)] : worldPick;
  const recipePick = query.get('map') ?? $('map').value;
  const recipe = recipePick === 'random' ? RECIPE_IDS[Math.floor(Math.random() * RECIPE_IDS.length)] : recipePick;
  const seed = 1 + Math.floor(Math.random() * 99999);
  const size = Number($('size').value);
  const count = Number($('teams').value);
  const difficulty = $('difficulty').value;
  const arsenal = ARSENALS[query.get('arsenal') ?? $('arsenal').value] ?? ARSENALS.classic;
  const sudden = Number($('sudden').value);
  const crates = { none: null, some: { chance: 0.3 }, many: { chance: 0.6 } }[$('crates').value];
  const colors = [profile.palette, ...PALETTES.map(p => p.id).filter(id => id !== profile.palette)];
  const hats = [profile.hat, 'beanie', 'pirate', 'chef'];
  return {
    kind, seed, theme, map: { recipe, seed }, crates, turnTime: Number($('turn-time').value),
    world: {
      windMax: 4, water: theme === 'forge' ? 'lava' : theme === 'moon' ? 'void' : 'water', gravity: theme === 'moon' ? 0.45 : 1,
      friction: theme === 'frozen' ? 0.12 : 1, suddenDeath: sudden || 9999,
    },
    teams: Array.from({ length: count }, (_, i) => ({
      name: PALETTES[colors[i]].name, size, color: colors[i], hat: hats[i], arsenal,
      controller: i === 0 || (i === 1 && kind === 'local') ? 'human' : 'cpu', difficulty,
    })),
  };
}

function launch(config, { attract = false } = {}) {
  const match = createMatch(config);
  game.config = config;
  game.match = match;
  game.attract = attract;
  game.level = config.level ? levelById(config.level) : null;
  game.paused = false;
  game.accumulator = 0;
  game.lastTurn = -1;
  game.resultTimer = 0;
  game.ais = match.teams.map((team, i) => (team.controller === 'cpu' ? createAI({ difficulty: team.difficulty, seed: config.seed * 3 + i }) : null));
  game.view.load(match);
  game.cameraMode = 'follow';
  syncCameraButton();
  hud.hint(null);
  input.clear();
  applySettings();
}

function startMatch(config) {
  launch(config);
  game.screen = 'playing';
  showPanel(null);
  hud.show(true);
  input.setEnabled(true);
  for (const id of ['pause', 'restart', 'camera']) $(id).disabled = false;
  $('pause').setAttribute('aria-label', 'Pause');
  $('playfield').focus?.();
  if (game.level) {
    hud.banner(`${game.level.id}. ${game.level.name}`, 1800);
    if (game.level.hints) hud.hints(game.level.hints);
  }
}

// A random battlefield can (rarely) have no room for every wormling, so a skirmish tries a few seeds before giving up.
function startSkirmish(kind) {
  $('skirmish-error').hidden = true;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      startMatch(skirmishConfig(kind));
      return;
    } catch (error) {
      console.warn('That battlefield did not work, trying another:', error);
    }
  }
  $('skirmish-error').textContent = 'Could not build a battlefield for those settings. Try fewer teams or wormlings.';
  $('skirmish-error').hidden = false;
}

function startLevel(id) {
  const level = levelById(id);
  if (!level) return;
  startMatch({ ...levelConfig(level, { hat: profile.hat, palette: profile.palette }), kind: 'level', level: id });
}

function startAttract() {
  const seed = 1 + Math.floor(Math.random() * 99999);
  const recipe = RECIPE_IDS[Math.floor(Math.random() * RECIPE_IDS.length)];
  const theme = WORLD_IDS[Math.floor(Math.random() * WORLD_IDS.length)];
  launch({
    kind: 'attract', seed, theme, map: { recipe, seed }, world: { windMax: 3 },
    teams: [{ size: 3, controller: 'cpu', difficulty: 'normal', color: 0 }, { size: 3, controller: 'cpu', difficulty: 'normal', color: 1 }],
  }, { attract: true });
  hud.show(false);
  input.setEnabled(false);
  game.screen = 'menu';
}

function openMenu() {
  screens.menuStats(profile);
  showPanel('menu');
}

function openCampaign(world) {
  const resume = levelById(resumeLevel(profile));
  screens.campaign(profile, world ?? resume.world);
  showPanel('campaign');
  $('level-grid').querySelector(`[data-level="${resume.id}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

function openBriefing(id) {
  game.briefId = id;
  screens.briefing(levelById(id));
  showPanel('briefing');
}

// Ends the current match and puts the title screen's attract match behind the menus.
function stopMatch() {
  hud.show(false);
  for (const id of ['pause', 'restart', 'camera']) $(id).disabled = true;
  game.paused = false;
  startAttract();
}

function leaveMatch(destination) {
  const world = game.level?.world;
  stopMatch();
  if (destination === 'campaign') openCampaign(world);
  else openMenu();
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const RESULT_REASONS = {
  wiped: 'Your whole team was wiped out.', 'out-of-time': 'You ran out of rounds.', 'out-of-shots': 'You ran out of shots.', draw: 'Nobody was left standing.',
};

function showResult() {
  const { match } = game;
  const result = match.result;
  game.screen = 'result';
  input.setEnabled(false);
  if (game.level) {
    const level = game.level;
    const outcome = evaluate(match, level);
    const applied = applyResult(profile, outcome);
    updateProfile(applied.profile);
    game.nextId = outcome.won ? nextLevel(profile, level.id) : null;
    const finished = outcome.won && level.id === 30;
    screens.result({
      eyebrow: `LEVEL ${level.id} · ${level.name.toUpperCase()}`,
      title: outcome.won ? (finished ? 'Campaign complete!' : level.boss ? 'Boss defeated!' : 'Level cleared!') : 'Level failed',
      detail: outcome.won ? `${plural(outcome.turns, 'turn')}, ${plural(outcome.kills, 'knock-out')}.` : RESULT_REASONS[result.reason] ?? 'So close. Try a different plan.',
      stars: outcome.stars, bonuses: outcome.bonuses,
      coins: outcome.won ? `+${applied.coins} coins${applied.firstClear ? ' (includes the first-clear bonus)' : ''}` : 'No coins this time.',
      next: Boolean(game.nextId) && game.nextId !== level.id, retry: outcome.won ? 'Replay' : 'Retry', menu: 'Campaign map',
    });
  } else {
    const winner = result.winner === null ? null : match.teams[result.winner];
    const stats = match.teams.map(team => `${team.name}: ${team.stats.dealt} damage, ${team.stats.kills} knock-outs`).join(' · ');
    screens.result({ title: winner ? `${winner.name} team wins!` : 'It’s a draw!', detail: `${plural(match.turn.number, 'turn')}. ${stats}.` });
  }
  showPanel('result');
}

function crateBanner(event, match) {
  if (match.worms[event.worm].team !== 0) return;
  hud.banner(event.kind === 'health' ? `+${event.amount} health` : `${WEAPONS[event.weapon].name} +${event.amount}`, 1200);
}

function drain() {
  const { match } = game;
  for (const event of match.events.splice(0)) {
    game.view.handleEvent(event);
    if (game.attract) continue;
    audio.handle(event, match);
    if (event.type === 'turn') {
      game.reach = 200;
      hud.announce(`${match.teams[event.team].name} team, ${match.worms[event.worm].name}`);
      const human = match.teams[event.team].controller === 'human';
      const duel = match.teams.filter(team => team.controller === 'human').length > 1;
      if (human && (duel || (event.number === 1 && !game.level))) hud.banner(`${match.worms[event.worm].name}'s turn`, 1100);
    }
    if (event.type === 'damage' && event.amount >= 40) hud.banner(event.amount >= 60 ? 'Massive hit!' : 'Direct hit!', 1100);
    if (event.type === 'death') hud.banner(event.cause === 'water' ? `${match.worms[event.worm].name} fell in the ${match.world.water === 'lava' ? 'lava' : 'sea'}` : `${match.worms[event.worm].name} is out`, 1500);
    if (event.type === 'crateDrop') hud.banner('Supply drop!', 1200);
    if (event.type === 'crate') crateBanner(event, match);
    if (event.type === 'waterRise') hud.banner(`Sudden death: the ${match.world.water === 'lava' ? 'lava' : 'sea'} is rising`, 1800);
  }
}

function stepOnce() {
  const { match } = game;
  const team = match.teams[match.turn.team];
  let tick;
  let aimed = null;
  if (team?.controller === 'human' && !game.attract) {
    tick = input.read();
    if (pendingSelect) {
      tick.select = pendingSelect;
      pendingSelect = null;
    }
    if (targeting()) {
      if (tick.fuse) {
        game.reach = clamp(game.reach + tick.fuse * 24, 40, 520);
        tick.fuse = 0;
      }
      const pressed = tick.charge && !game.prevCharge;
      if (pressed && !tick.target && !input.mouse()) tick.target = keyboardTarget();
      const attempted = tick.charge || WEAPONS[match.turn.weapon].clickFires;
      if (tick.target && attempted) aimed = { weapon: match.turn.weapon, turn: match.turn.number, used: match.turn.used[match.turn.weapon] ?? 0 };
    }
    game.prevCharge = tick.charge;
  } else {
    tick = game.ais[match.turn.team]?.input(match, DT) ?? neutralInput();
  }
  step(match, tick, DT);
  if (aimed && match.turn.number === aimed.turn && match.turn.phase === 'aiming' && (match.turn.used[aimed.weapon] ?? 0) === aimed.used) {
    hud.banner(aimed.weapon === 'plank' ? 'Too far to reach' : 'Not there', 800);
  }
  drain();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (game.lastTime || now)) / 1000, 0.1);
  game.lastTime = now;
  const { match, view } = game;
  if (!match || !view) return;
  const running = !game.paused && !document.hidden && game.screen !== 'result';
  if (running) {
    game.accumulator += dt;
    let guard = 0;
    while (game.accumulator >= DT && guard++ < 8) {
      stepOnce();
      game.accumulator -= DT;
    }
    if (guard >= 8) game.accumulator = 0;
  }
  if (game.attract && match.result) {
    game.attractTimer += dt;
    if (game.attractTimer > 3) {
      game.attractTimer = 0;
      startAttract();
      return;
    }
  }
  if (!game.attract && match.result && game.screen === 'playing' && match.turn.phase === 'result') {
    game.resultTimer += dt;
    if (game.resultTimer > 1.6) {
      game.resultTimer = 0;
      showResult();
    }
  }
  if (!game.attract) {
    if (match.result) hud.hint(null);
    hud.announce(hud.update(match, { humanTurn: isHumanTurn() }));
    hud.updateObjective(match, game.level?.bonuses);
  }
  game.frames++;
  game.frameTime += dt;
  if (game.frameTime >= 0.5) {
    if (profile.settings.fps && !game.attract && game.screen === 'playing') hud.fps(`${Math.round(game.frames / game.frameTime)} fps`);
    game.frames = 0;
    game.frameTime = 0;
  }
  if (!document.hidden) {
    const mouse = input.mouse();
    view.render(dt, running ? game.accumulator / DT : 1, {
      paused: game.paused, cameraMode: game.attract ? 'follow' : game.cameraMode, humanTurn: isAiming(), sway: true,
      assist: profile.settings.aim, markers: profile.settings.markers,
      cursor: mouse && isAiming() ? view.pick(mouse.x, mouse.y) : targeting() ? keyboardTarget() : null,
    });
  }
}

async function use2d(reason) {
  console.warn('Using the 2D view:', reason);
  const { createView2d } = await import('#render/view2d');
  const previous = game.view;
  // The WebGL canvas stays (invisible) because it is what receives the mouse and touch input.
  $('stage').style.opacity = '0';
  game.view = createView2d({ overlay: $('labels'), reducedMotion });
  game.view.resize();
  if (game.match) game.view.load(game.match);
  previous?.dispose?.();
  game.mode2d = true;
}

const BACK = { campaign: 'menu', skirmish: 'menu', wardrobe: 'menu', settings: 'menu', briefing: 'campaign' };

function navigate(name) {
  if (name === 'menu') openMenu();
  else if (name === 'campaign') openCampaign(game.briefId ? levelById(game.briefId).world : undefined);
  else if (name === 'wardrobe') { screens.wardrobe(profile); showPanel('wardrobe'); }
  else if (name === 'settings') { screens.settings(profile); showPanel('settings'); }
  else showPanel(name);
}

function wireUi() {
  const click = (id, handler) => $(id).addEventListener('click', handler);
  click('menu-campaign', () => { audio.play('click'); openCampaign(); });
  click('menu-skirmish', () => navigate('skirmish'));
  click('menu-wardrobe', () => navigate('wardrobe'));
  click('menu-settings', () => navigate('settings'));
  for (const id of ['campaign-back', 'skirmish-back', 'wardrobe-back', 'settings-back']) click(id, () => navigate('menu'));
  click('briefing-back', () => navigate('campaign'));
  click('briefing-start', () => startLevel(game.briefId));
  click('play-computer', () => startSkirmish('computer'));
  click('play-local', () => startSkirmish('local'));
  click('again', () => startMatch(game.config));
  click('result-next', () => {
    const next = game.nextId;
    stopMatch();
    openBriefing(next);
  });
  click('result-menu', () => leaveMatch(game.level ? 'campaign' : 'menu'));
  click('paused-menu', () => leaveMatch(game.level ? 'campaign' : 'menu'));
  click('paused-restart', () => { game.paused = false; startMatch(game.config); });
  click('resume', () => togglePause(false));
  click('pause', () => togglePause());
  click('restart', () => command('restart'));
  click('sound', toggleSound);
  click('camera', cycleCamera);
  click('reset-save', () => {
    if (!screens.armReset()) return;
    updateProfile(loadProfile(null));
    applySettings();
    screens.settings(profile);
    screens.menuStats(profile);
  });
  const firstGesture = () => {
    gestured = true;
    applySettings();
    for (const name of ['pointerdown', 'keydown']) window.removeEventListener(name, firstGesture, true);
  };
  for (const name of ['pointerdown', 'keydown']) window.addEventListener(name, firstGesture, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(true); });
  window.addEventListener('blur', () => { if (game.screen === 'playing') togglePause(true); });
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat || event.defaultPrevented) return;
    if (game.screen === 'playing' && !game.attract) {
      event.preventDefault();
      togglePause();
    } else if (BACK[game.panel]) {
      event.preventDefault();
      navigate(BACK[game.panel]);
    }
  });
}

async function boot() {
  if (location.protocol === 'file:') return;
  const query = new URLSearchParams(location.search);
  try {
    if (query.get('view') === '2d') await use2d('requested');
    else {
      const { createView } = await import('#render/view3d');
      game.view = createView({
        canvas: $('stage'), overlay: $('labels'), reducedMotion,
        onLost: () => { use2d('the graphics context was lost').then(() => hud.banner('3D graphics lost: continuing in 2D', 2600)).catch(fatal); },
      });
    }
  } catch (error) {
    try {
      await use2d(error);
    } catch (second) {
      fatal(second);
      return;
    }
  }
  window.addEventListener('error', event => console.error(event.error ?? event.message));
  wireUi();
  window.__worms = game;
  game.start = startMatch;
  game.startLevel = startLevel;
  Object.defineProperty(game, 'profile', { get: () => profile });
  syncCameraButton();
  applySettings();
  if (query.has('level') && levelById(Number(query.get('level')))) startLevel(Number(query.get('level')));
  else if (query.has('play')) startSkirmish(query.get('play') === 'local' ? 'local' : 'computer');
  else {
    startAttract();
    openMenu();
  }
  requestAnimationFrame(frame);
}

boot();
