import { createMatch, step, neutralInput, activeWorm } from '#sim/match';
import { createAI } from '#sim/ai';
import { RECIPE_IDS } from '#sim/mapgen';
import { DT } from '#sim/constants';
import { ARSENALS, WEAPONS } from '#sim/weapons';
import { createAudio } from '#ui/audio';
import { createHud } from '#ui/hud';
import { createInput } from '#ui/input';

const $ = id => document.getElementById(id);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

const game = {
  match: null, config: null, ais: [], accumulator: 0, paused: false, screen: 'menu', cameraMode: 'follow',
  attract: false, attractTimer: 0, view: null, lastTime: 0, lastTurn: -1,
};
const audio = createAudio();
const settings = { assist: 'short' };

function fatal(error) {
  console.error(error);
  $('fatal').hidden = false;
  $('overlay').hidden = true;
}

function showPanel(name) {
  $('overlay').hidden = !name;
  for (const id of ['menu', 'paused', 'result']) $(`panel-${id}`).hidden = id !== name;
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

function toggleSound() {
  const on = audio.setEnabled(!audio.enabled);
  $('sound').setAttribute('aria-pressed', String(on));
  $('sound').title = `Sound: ${on ? 'on' : 'off'} (S)`;
  if (on) audio.play('click');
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
  input.clear();
  $('pause').setAttribute('aria-label', next ? 'Resume' : 'Pause');
  showPanel(next ? 'paused' : null);
  if (next) $('resume').focus();
}

const WORLD_IDS = ['meadow', 'forest', 'desert', 'frozen', 'forge', 'moon'];

function buildConfig(kind) {
  const query = new URLSearchParams(location.search);
  const worldPick = query.get('theme') ?? $('world').value;
  const theme = worldPick === 'random' ? WORLD_IDS[Math.floor(Math.random() * WORLD_IDS.length)] : worldPick;
  const recipePick = query.get('map') ?? $('map').value;
  const recipe = recipePick === 'random' ? RECIPE_IDS[Math.floor(Math.random() * RECIPE_IDS.length)] : recipePick;
  const seed = 1 + Math.floor(Math.random() * 99999);
  const size = Number($('size').value);
  const difficulty = $('difficulty').value;
  const computer = kind === 'computer';
  const arsenal = ARSENALS[query.get('arsenal')] ?? ARSENALS.classic;
  return {
    kind, seed, theme, map: { recipe, seed },
    world: { windMax: 4, water: theme === 'forge' ? 'lava' : theme === 'moon' ? 'void' : 'water', gravity: theme === 'moon' ? 0.45 : 1, friction: theme === 'frozen' ? 0.12 : 1 },
    teams: [
      { size, controller: 'human', color: 0, arsenal },
      { size, controller: computer ? 'cpu' : 'human', difficulty, color: 1, arsenal },
    ],
  };
}

function launch(config, { attract = false } = {}) {
  const match = createMatch(config);
  game.config = config;
  game.match = match;
  game.attract = attract;
  game.paused = false;
  game.accumulator = 0;
  game.lastTurn = -1;
  game.ais = match.teams.map((team, i) => (team.controller === 'cpu' ? createAI({ difficulty: team.difficulty, seed: config.seed * 3 + i }) : null));
  game.view.load(match);
  game.cameraMode = 'follow';
  syncCameraButton();
  input.clear();
}

function startMatch(config) {
  launch(config);
  game.screen = 'playing';
  showPanel(null);
  hud.show(true);
  input.setEnabled(true);
  for (const id of ['pause', 'restart', 'camera']) $(id).disabled = false;
  document.querySelector('#playfield').focus?.();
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

function toMenu() {
  hud.show(false);
  for (const id of ['pause', 'restart', 'camera']) $(id).disabled = true;
  showPanel('menu');
  startAttract();
  $('play-computer').focus();
}

function showResult() {
  const { match } = game;
  const result = match.result;
  const winner = result.winner === null ? null : match.teams[result.winner];
  game.screen = 'result';
  input.setEnabled(false);
  $('result-title').textContent = winner ? `${winner.name} team wins!` : 'It’s a draw!';
  const stats = match.teams.map(team => `${team.name}: ${team.stats.dealt} damage, ${team.stats.kills} knock-outs`).join(' · ');
  $('result-detail').textContent = `${match.turn.number} turns. ${stats}.`;
  showPanel('result');
  $('result-title').focus();
}

function drain() {
  const { match } = game;
  for (const event of match.events.splice(0)) {
    game.view.handleEvent(event);
    if (!game.attract) {
      audio.handle(event, match);
      if (event.type === 'turn') {
        hud.announce(`${match.teams[event.team].name} team, ${match.worms[event.worm].name}`);
        const human = match.teams[event.team].controller === 'human';
        const duel = match.teams.filter(team => team.controller === 'human').length > 1;
        if (human && (duel || event.number === 1)) hud.banner(`${match.worms[event.worm].name}'s turn`, 1100);
      }
      if (event.type === 'damage' && event.amount >= 40) hud.banner(event.amount >= 60 ? 'Massive hit!' : 'Direct hit!', 1100);
      if (event.type === 'death') hud.banner(event.cause === 'water' ? `${match.worms[event.worm].name} fell in the sea` : `${match.worms[event.worm].name} is out`, 1500);
      if (event.type === 'crateDrop') hud.banner('Supply drop!', 1200);
      if (event.type === 'waterRise') hud.banner('Sudden death: the sea is rising', 1800);
    }
  }
}

function stepOnce() {
  const { match } = game;
  const team = match.teams[match.turn.team];
  let tick;
  if (team?.controller === 'human' && !game.attract) {
    tick = input.read();
    if (pendingSelect) {
      tick.select = pendingSelect;
      pendingSelect = null;
    }
  } else {
    tick = game.ais[match.turn.team]?.input(match, DT) ?? neutralInput();
  }
  step(match, tick, DT);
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
    game.resultTimer = (game.resultTimer ?? 0) + dt;
    if (game.resultTimer > 1.6) {
      game.resultTimer = 0;
      showResult();
    }
  }
  if (!game.attract) {
    const text = hud.update(match, { humanTurn: isHumanTurn() });
    hud.announce(text);
  }
  if (!document.hidden) {
    const mouse = input.mouse();
    view.render(dt, running ? game.accumulator / DT : 1, {
      paused: game.paused, cameraMode: game.attract ? 'follow' : game.cameraMode, humanTurn: isAiming(), sway: true,
      assist: settings.assist, cursor: mouse && isAiming() ? view.pick(mouse.x, mouse.y) : null,
    });
  }
}

async function use2d(reason) {
  console.warn('Using the 2D view:', reason);
  const { createView2d } = await import('#render/view2d');
  const previous = game.view;
  $('stage').hidden = true;
  game.view = createView2d({ overlay: $('labels'), reducedMotion: () => motion.matches });
  game.view.resize();
  if (game.match) game.view.load(game.match);
  previous?.dispose?.();
  game.mode2d = true;
}

async function boot() {
  if (location.protocol === 'file:') return;
  const query = new URLSearchParams(location.search);
  try {
    if (query.get('view') === '2d') await use2d('requested');
    else {
      const { createView } = await import('#render/view3d');
      game.view = createView({
        canvas: $('stage'), overlay: $('labels'), reducedMotion: () => motion.matches,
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
  $('play-computer').addEventListener('click', () => startMatch(buildConfig('computer')));
  $('play-local').addEventListener('click', () => startMatch(buildConfig('local')));
  $('again').addEventListener('click', () => startMatch(game.config));
  $('result-menu').addEventListener('click', toMenu);
  $('paused-menu').addEventListener('click', () => { game.paused = false; toMenu(); });
  $('resume').addEventListener('click', () => togglePause(false));
  $('pause').addEventListener('click', () => togglePause());
  $('restart').addEventListener('click', () => command('restart'));
  $('sound').addEventListener('click', toggleSound);
  $('camera').addEventListener('click', cycleCamera);
  document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(true); });
  window.addEventListener('blur', () => { if (game.screen === 'playing') togglePause(true); });
  window.__worms = game;
  game.start = startMatch;
  syncCameraButton();
  if (query.has('play')) startMatch(buildConfig(query.get('play') === 'local' ? 'local' : 'computer'));
  else toMenu();
  requestAnimationFrame(frame);
}

boot();
void WEAPONS;
