// The menu screens: campaign map, briefing, result, wardrobe and settings. They only build DOM from data
// and report what the player chose through `on`; the game controller decides what happens next.
import { WORLDS, levelConfig, worldLevels } from '#sim/levels';
import { isUnlocked, maxStars, starsOf, totalStars, worldProgress } from '#sim/campaign';
import { bonusLabel } from '#sim/objectives';
import { HATS, PALETTES, owns } from '#sim/wardrobe';
import { TEAM_COLORS } from '#render/models3d';

const STAR = '★';
const EMPTY_STAR = '☆';
export const starText = (count, max = 3) => STAR.repeat(count) + EMPTY_STAR.repeat(max - count);

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

export function describeObjective(level) {
  const goal = level.objective;
  switch (goal.kind) {
    case 'crates': return `Collect ${goal.count} crates within ${goal.limit} rounds, or defeat every enemy.`;
    case 'survive': return `Survive ${goal.rounds} rounds, or defeat every enemy.`;
    case 'targets': return `Destroy all ${level.objects.filter(o => o.target).length} targets with at most ${goal.shots} shots, within ${goal.limit} rounds.`;
    case 'boss': return `Defeat ${level.enemies.find(e => e.worms?.[0]?.boss)?.name ?? 'the boss'}.`;
    default: return 'Defeat every enemy wormling.';
  }
}

function describeConditions(level) {
  const { world } = levelConfig(level);
  const parts = [world.windFixed === 0 ? 'No wind' : `Wind up to ${world.windMax}`];
  if (world.gravity < 1) parts.push('Low gravity');
  if (world.friction < 0.5) parts.push('Slippery ice');
  if (world.water === 'lava') parts.push('Lava sea');
  if (world.suddenDeath !== undefined && world.suddenDeath < 20) parts.push(`Rising ${world.water === 'lava' ? 'lava' : 'water'} from round ${world.suddenDeath}`);
  return parts.join(' · ');
}

const SETTING_FIELDS = [
  { key: 'quality', label: 'Graphics quality', options: [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] },
  { key: 'motion', label: 'Motion effects', options: [['auto', 'Follow system'], ['reduced', 'Reduced'], ['full', 'Full']] },
  { key: 'aim', label: 'Aim assist', options: [['off', 'Off'], ['short', 'Short'], ['long', 'Long']] },
  { key: 'touch', label: 'On-screen controls', options: [['auto', 'Touch screens only'], ['on', 'Always'], ['off', 'Never']] },
  { key: 'sound', label: 'Sound effects', type: 'checkbox' },
  { key: 'markers', label: 'Shape markers beside names', type: 'checkbox' },
  { key: 'fps', label: 'Show frame rate', type: 'checkbox' },
];

// Rebuilds a list of controls but keeps keyboard focus on the same one (matched by `data-key`).
function rebuild(container, nodes) {
  const key = container.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  container.replaceChildren(...nodes);
  if (key) container.querySelector(`[data-key="${key}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

export function createScreens(on) {
  const $ = id => document.getElementById(id);
  let world = 0;
  let resetArmed = false;

  function menuStats(profile) {
    $('menu-stats').textContent = profile.stats.matches || totalStars(profile)
      ? `${STAR} ${totalStars(profile)} / ${maxStars()} stars · ${profile.coins} coins`
      : 'New here? Start the campaign: the first level teaches the basics.';
  }

  function campaign(profile, focus = world) {
    world = focus;
    $('campaign-totals').textContent = `${STAR} ${totalStars(profile)} / ${maxStars()} · ${profile.coins} coins`;
    rebuild($('world-tabs'), WORLDS.map((w, index) => {
      const progress = worldProgress(profile, index);
      return el('button', {
        type: 'button', class: 'world-tab', 'data-key': `world-${index}`, 'aria-pressed': String(index === world), disabled: !progress.unlocked,
        style: `--accent:${w.accent}`, title: progress.unlocked ? w.name : `${w.name} (locked: clear the previous boss)`,
        onClick: () => campaign(profile, index),
      }, el('b', { text: `${index + 1}` }), el('span', { text: w.name }), el('small', { text: progress.unlocked ? `${progress.stars}/${progress.max}` : 'locked' }));
    }));
    $('world-blurb').textContent = WORLDS[world].blurb;
    $('level-grid').style.setProperty('--accent', WORLDS[world].accent);
    $('level-grid').replaceChildren(...worldLevels(world).map(level => {
      const stars = starsOf(profile, level.id);
      const open = isUnlocked(profile, level.id);
      const status = open ? (stars ? `${stars} of 3 stars` : 'not cleared yet') : 'locked';
      return el('button', {
        type: 'button', class: `level${level.boss ? ' boss' : ''}${stars ? ' cleared' : ''}`, disabled: !open, 'data-level': level.id,
        'aria-label': `Level ${level.id}, ${level.name}${level.boss ? ', boss' : ''}, ${status}`,
        onClick: () => on.level(level.id),
      }, el('b', { text: level.boss ? '☠' : String(level.id) }), el('span', { text: level.name }),
      el('small', { text: open ? starText(stars) : '🔒', 'aria-hidden': 'true' }));
    }));
  }

  function briefing(level) {
    const w = WORLDS[level.world];
    $('briefing-eyebrow').textContent = `LEVEL ${level.id} · ${w.name.toUpperCase()}${level.boss ? ' · BOSS' : ''}`;
    $('briefing-title').textContent = level.name;
    $('briefing-blurb').textContent = level.blurb;
    $('briefing-objective').textContent = describeObjective(level);
    $('briefing-bonuses').replaceChildren(...level.bonuses.map(bonus => el('li', { text: `${STAR} ${bonusLabel(bonus)}` })));
    $('briefing-enemy').textContent = level.enemies.map(e => `${e.name ?? 'Computer'}: ${e.size} wormling${e.size > 1 ? 's' : ''}, ${e.difficulty}`).join(' · ');
    $('briefing-conditions').textContent = describeConditions(level);
    $('briefing-hints').replaceChildren(...(level.hints ?? []).map(text => el('li', { text })));
    $('briefing-hints').hidden = !level.hints?.length;
  }

  function result({ title, detail, stars = null, bonuses = null, coins = null, next = false, retry = 'Play again', menu = 'Menu', eyebrow = 'MATCH COMPLETE' }) {
    $('result-eyebrow').textContent = eyebrow;
    $('result-title').textContent = title;
    $('result-detail').textContent = detail;
    const starBox = $('result-stars');
    starBox.hidden = stars === null;
    if (stars !== null) {
      starBox.setAttribute('role', 'img');
      starBox.setAttribute('aria-label', `${stars} of 3 stars`);
      starBox.replaceChildren(...[0, 1, 2].map(i => el('span', { class: i < stars ? 'on' : '', style: `--i:${i}`, text: STAR })));
    }
    const list = $('result-bonuses');
    list.hidden = !bonuses;
    if (bonuses) list.replaceChildren(...bonuses.map(b => el('li', { class: b.state, text: `${b.state === 'ok' ? '✔' : '✘'} ${b.label}` })));
    $('result-coins').hidden = coins === null;
    if (coins !== null) $('result-coins').textContent = coins;
    $('result-next').hidden = !next;
    $('again').textContent = retry;
    $('result-menu').textContent = menu;
  }

  function wardrobe(profile) {
    $('wardrobe-coins').textContent = `${profile.coins} coins`;
    const item = (kind, id, name, price, extra) => {
      const have = owns(profile, kind, id);
      const worn = kind === 'hat' ? profile.hat === id : profile.palette === id;
      const state = worn ? 'Wearing' : have ? 'Wear' : `${price} coins`;
      return el('button', {
        type: 'button', class: `shop-item${worn ? ' worn' : ''}${have ? '' : ' locked'}`, 'aria-pressed': String(worn), 'data-key': `${kind}-${id}`,
        disabled: !have && profile.coins < price, onClick: () => (have ? on.equip(kind, id) : on.buy(kind, id)),
        'aria-label': `${name}, ${worn ? 'wearing' : have ? 'owned, tap to wear' : `${price} coins, tap to buy`}`,
      }, extra, el('span', { text: name }), el('small', { text: state }));
    };
    rebuild($('hat-grid'), HATS.map(h => item('hat', h.id, h.name, h.price, el('i', { class: 'hat-icon', 'aria-hidden': 'true', text: h.icon }))));
    rebuild($('palette-grid'), PALETTES.map(p => {
      const colors = TEAM_COLORS[p.id];
      const swatch = el('i', { class: 'swatch', 'aria-hidden': 'true', style: `background:#${colors.body.toString(16).padStart(6, '0')}`, text: colors.shape });
      return item('palette', p.id, p.name, p.price, swatch);
    }));
  }

  function settings(profile) {
    const form = $('settings-form');
    form.replaceChildren(...SETTING_FIELDS.map(field => {
      const id = `setting-${field.key}`;
      if (field.type === 'checkbox') {
        const box = el('input', { type: 'checkbox', id, checked: Boolean(profile.settings[field.key]) });
        box.addEventListener('change', () => on.setting(field.key, box.checked));
        return el('label', { class: 'check', for: id }, el('span', { text: field.label }), box);
      }
      const select = el('select', { id }, ...field.options.map(([value, label]) => el('option', { value, text: label, selected: profile.settings[field.key] === value })));
      select.addEventListener('change', () => on.setting(field.key, select.value));
      return el('label', { for: id }, el('span', { text: field.label }), select);
    }));
    resetArmed = false;
    $('reset-save').textContent = 'Reset progress';
  }

  function armReset() {
    if (!resetArmed) {
      resetArmed = true;
      $('reset-save').textContent = 'Press again to erase everything';
      return false;
    }
    resetArmed = false;
    $('reset-save').textContent = 'Reset progress';
    return true;
  }

  return { menuStats, campaign, briefing, result, wardrobe, settings, armReset };
}
