// Reads the match and keeps the on-screen HUD in step with it.
import { TEAM_COLORS } from '#render/models3d';
import { WEAPONS, WEAPON_IDS } from '#sim/weapons';
import { bonusStatus, bossOf, objectiveStatus } from '#sim/objectives';
import { icon } from '#ui/icons';

const hex = n => `#${n.toString(16).padStart(6, '0')}`;

export function createHud(root, { onSelect }) {
  const $ = id => root.querySelector(`#${id}`);
  const els = {
    hud: root, bars: $('team-bars'), timer: $('timer'), timerText: $('timer-text'), ring: $('timer-ring'), turn: $('turn-name'),
    windFill: $('wind-fill'), windText: $('wind-text'), banner: $('banner'), bar: $('weapon-bar'), name: $('weapon-name'),
    note: $('weapon-note'), fuse: $('weapon-fuse'), power: $('power-fill'),
    objective: $('objective'), objectiveLabel: $('objective-label'), objectiveDetail: $('objective-detail'), bonuses: $('objective-bonuses'),
    boss: $('boss'), bossName: $('boss-name'), bossFill: $('boss-fill'), hint: $('hint'), fps: $('fps'),
  };
  let objectiveKey = '';
  let hintTimer = 0;
  let barKey = '';
  let bannerTimer = 0;
  let announced = '';
  const RING = 119.4;

  function slots(match) {
    const ammo = match.teams[match.turn.team]?.ammo ?? {};
    return WEAPON_IDS.filter(id => (ammo[id] ?? 0) > 0);
  }

  function buildBar(match) {
    const team = match.teams[match.turn.team];
    const list = slots(match);
    const key = `${match.turn.team}:${list.join(',')}`;
    if (key === barKey) return;
    barKey = key;
    els.bar.replaceChildren();
    list.forEach((id, index) => {
      const def = WEAPONS[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.weapon = id;
      button.title = `${def.name}${index < 10 ? ` (${(index + 1) % 10})` : ''}`;
      button.setAttribute('aria-label', def.name);
      button.innerHTML = `${icon(id)}${index < 10 ? `<b>${(index + 1) % 10}</b>` : ''}<small></small>`;
      button.addEventListener('click', () => onSelect(id));
      els.bar.append(button);
    });
    void team;
  }

  return {
    slots,
    show(visible) { els.hud.hidden = !visible; },
    banner(text, ms = 1600) {
      const live = document.getElementById('messages');
      if (live) live.textContent = text;
      els.banner.textContent = text;
      els.banner.classList.add('show');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => els.banner.classList.remove('show'), ms);
    },
    update(match, ctx = {}) {
      const t = match.turn;
      buildBar(match);
      els.bars.replaceChildren(...match.teams.map((team, i) => {
        const colors = TEAM_COLORS[team.color % TEAM_COLORS.length];
        const alive = team.worms.filter(id => match.worms[id].alive).length;
        const hp = team.worms.reduce((sum, id) => sum + (match.worms[id].alive ? match.worms[id].hp : 0), 0);
        const max = team.worms.reduce((sum, id) => sum + match.worms[id].maxHp, 0);
        const div = document.createElement('div');
        div.className = `team-bar${i === t.team && t.phase !== 'result' ? ' current' : ''}${alive ? '' : ' out'}`;
        div.style.color = hex(colors.light);
        div.innerHTML = `<span class="mark" aria-hidden="true">${colors.shape}</span><span class="name">${team.name}</span><span class="bar"><i style="width:${Math.round((hp / max) * 100)}%"></i></span><span class="hp">${hp}</span>`;
        return div;
      }));
      const worm = match.worms[t.worm];
      const team = match.teams[t.team];
      const left = Math.ceil(t.timer);
      els.timerText.textContent = t.phase === 'aiming' ? String(left) : t.phase === 'action' ? String(Math.ceil(t.retreat)) : '–';
      els.timer.dataset.urgent = String(t.phase === 'aiming' && t.timer <= 10);
      const fraction = t.phase === 'aiming' ? t.timer / match.turnTime : t.phase === 'action' ? t.retreat / 4 : 1;
      els.ring.style.strokeDashoffset = String(RING * (1 - Math.max(0, Math.min(1, fraction))));
      els.turn.textContent = worm && t.phase !== 'result' ? `${team.name} · ${worm.name}${team.controller === 'cpu' ? ' (computer)' : ''}` : 'Match over';
      const wind = match.wind;
      const strength = Math.min(1, Math.abs(wind) / 5);
      els.windFill.style.width = `${strength * 50}%`;
      els.windFill.style.left = wind < 0 ? `${50 - strength * 50}%` : '50%';
      els.windText.textContent = wind === 0 ? 'calm' : `${wind < 0 ? '◀' : '▶'} ${Math.abs(wind)}`;
      const def = WEAPONS[t.weapon];
      els.name.textContent = def.name;
      els.note.textContent = def.mode === 'target' ? `${def.note} Click the map, or aim and press Space ([ ] sets the distance).` : def.note;
      els.fuse.textContent = def.fuse ? `Fuse ${t.fuse} s` : '';
      els.power.style.width = `${Math.round((def.mode === 'charge' ? t.charge : 0) * 100)}%`;
      els.bar.querySelectorAll('button').forEach(button => {
        const id = button.dataset.weapon;
        const count = team.ammo[id];
        button.setAttribute('aria-pressed', String(id === t.weapon));
        button.querySelector('small').textContent = Number.isFinite(count) ? String(count) : '';
        button.disabled = !ctx.humanTurn || t.phase !== 'aiming';
      });
      const text = `${team.name}, ${worm?.name ?? ''}, ${def.name}, wind ${wind === 0 ? 'calm' : `${Math.abs(wind)} ${wind < 0 ? 'left' : 'right'}`}`;
      return text;
    },
    // Objective, bonus goals and boss bar for a campaign level; `goals` are the level's bonus goals.
    updateObjective(match, goals) {
      const campaign = Boolean(match.config.objective);
      els.objective.hidden = !campaign;
      if (!campaign) {
        els.boss.hidden = true;
        return;
      }
      const status = objectiveStatus(match);
      const bonuses = bonusStatus(match, goals ?? []);
      const key = `${status.label}|${status.detail}|${bonuses.map(b => `${b.label}:${b.state}`).join()}`;
      if (key !== objectiveKey) {
        objectiveKey = key;
        els.objectiveLabel.textContent = status.label;
        els.objectiveDetail.textContent = status.detail;
        els.bonuses.replaceChildren(...bonuses.map(b => {
          const li = document.createElement('li');
          li.className = b.state;
          li.textContent = `${b.state === 'ok' ? '✔' : b.state === 'failed' ? '✘' : '★'} ${b.label}`;
          return li;
        }));
      }
      const boss = bossOf(match);
      els.boss.hidden = !boss;
      if (boss) {
        els.bossName.textContent = boss.name;
        els.bossFill.style.width = `${Math.max(0, Math.round((boss.hp / boss.maxHp) * 100))}%`;
      }
    },
    hint(text, ms = 6000) {
      clearTimeout(hintTimer);
      els.hint.hidden = !text;
      els.hint.textContent = text ?? '';
      if (text) hintTimer = setTimeout(() => { els.hint.hidden = true; }, ms);
    },
    // Shows tutorial hints one after another, so a new player sees how to fire before the first turn is over.
    hints(list, ms = 6500) {
      clearTimeout(hintTimer);
      const show = index => {
        els.hint.hidden = index >= list.length;
        if (index >= list.length) return;
        els.hint.textContent = list[index];
        hintTimer = setTimeout(() => show(index + 1), ms);
      };
      show(0);
    },
    fps(text) {
      els.fps.hidden = !text;
      if (text) els.fps.textContent = text;
    },
    announce(text) {
      if (text === announced) return;
      announced = text;
      const live = document.getElementById('announcement');
      if (live) live.textContent = text;
    },
  };
}
