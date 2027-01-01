// Objectives decide when a match is won or lost. Skirmish is last team standing. A campaign level adds an
// objective (`match.config.objective`) and bonus goals; in a level the player is always team 0, so
// `winner === 0` is a win and anything else, a draw included, is a loss.
export const PLAYER = 0;

export function aliveTeams(match) {
  return match.teams.filter(team => team.worms.some(id => match.worms[id].alive));
}

export function teamHealth(match, teamIndex) {
  return match.teams[teamIndex].worms.reduce((sum, id) => sum + (match.worms[id].alive ? match.worms[id].hp : 0), 0);
}

export function teamMaxHealth(match, teamIndex) {
  return match.teams[teamIndex].worms.reduce((sum, id) => sum + match.worms[id].maxHp, 0);
}

export const targetsLeft = match => match.objects.filter(o => o.target && !o.dead).length;
export const bossOf = match => match.worms.find(w => w.boss) ?? null;

const enemiesLeft = match => aliveTeams(match).filter(team => team.index !== PLAYER).length;

// Returns null while the match goes on, or { winner, reason } (winner null is a draw).
export function checkObjective(match) {
  const alive = aliveTeams(match);
  if (alive.length === 0) return { winner: null, reason: 'draw' };
  const objective = match.config.objective;
  if (!objective) return alive.length === 1 ? { winner: alive[0].index, reason: 'last-team' } : null;
  if (!alive.some(team => team.index === PLAYER)) return { winner: alive[0].index, reason: 'wiped' };
  const won = reason => ({ winner: PLAYER, reason });
  const player = match.teams[PLAYER];
  if (enemiesLeft(match) === 0) return won('last-team');
  switch (objective.kind) {
    case 'boss': {
      const boss = bossOf(match);
      if (boss && !boss.alive) return won('boss');
      break;
    }
    case 'crates':
      if (player.stats.crates >= objective.count) return won('crates');
      break;
    case 'survive':
      if (match.round >= objective.rounds) return won('survived');
      break;
    case 'targets':
      if (targetsLeft(match) === 0) return won('targets');
      // Judged once the turn has fully resolved, so the last shot still gets to explode its barrels.
      if (objective.shots && player.stats.shots >= objective.shots && match.turn.phase === 'resolution') {
        return { winner: alive.find(team => team.index !== PLAYER).index, reason: 'out-of-shots' };
      }
      break;
    default:
  }
  if (objective.limit && match.round >= objective.limit) {
    return { winner: alive.find(team => team.index !== PLAYER).index, reason: 'out-of-time' };
  }
  return null;
}

// What the HUD shows for the objective: a headline and the running count.
export function objectiveStatus(match) {
  const objective = match.config.objective ?? { kind: 'eliminate' };
  const player = match.teams[PLAYER];
  switch (objective.kind) {
    case 'boss': {
      const boss = bossOf(match);
      return { label: 'Defeat the boss', detail: boss ? `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}` : '' };
    }
    case 'crates':
      return { label: 'Collect crates', detail: `${Math.min(player.stats.crates, objective.count)} / ${objective.count}` };
    case 'survive':
      return { label: 'Survive', detail: `round ${Math.min(match.round + 1, objective.rounds)} / ${objective.rounds}` };
    case 'targets': {
      const left = targetsLeft(match);
      const shots = objective.shots ? ` · shots ${player.stats.shots} / ${objective.shots}` : '';
      return { label: 'Destroy the targets', detail: `${left} left${shots}` };
    }
    default: {
      const left = match.worms.filter(w => w.alive && w.team !== PLAYER).length;
      return { label: 'Defeat the enemy team', detail: `${left} left` };
    }
  }
}

export const BONUS_KINDS = {
  noLoss: () => 'Lose no wormlings',
  turns: n => `Win within ${n} turns`,
  health: n => `Finish with ${n}% health`,
  shots: n => `Use at most ${n} shots`,
  splash: n => `Sink ${n} enemy wormling${n > 1 ? 's' : ''}`,
  crates: n => `Collect ${n} crate${n > 1 ? 's' : ''}`,
};

export const bonusLabel = bonus => BONUS_KINDS[bonus.kind](bonus.n);

// 'ok', 'failed' or 'pending'. While the match runs, goals that can still be recovered stay pending;
// `final` settles them against the finished match.
export function bonusState(match, bonus, final = false) {
  const player = match.teams[PLAYER];
  const { stats } = player;
  const lost = player.worms.some(id => !match.worms[id].alive);
  const health = (teamHealth(match, PLAYER) / teamMaxHealth(match, PLAYER)) * 100;
  const settle = ok => (ok ? 'ok' : 'failed');
  switch (bonus.kind) {
    case 'noLoss':
      return lost ? 'failed' : final ? 'ok' : 'pending';
    case 'turns':
      return stats.turns > bonus.n ? 'failed' : final ? 'ok' : 'pending';
    case 'shots':
      return stats.shots > bonus.n ? 'failed' : final ? 'ok' : 'pending';
    case 'health':
      return final ? settle(health >= bonus.n) : 'pending';
    case 'splash':
      return stats.splashed >= bonus.n ? 'ok' : final ? 'failed' : 'pending';
    case 'crates':
      return stats.crates >= bonus.n ? 'ok' : final ? 'failed' : 'pending';
    default:
      return 'pending';
  }
}

export const bonusStatus = (match, bonuses = [], final = false) =>
  bonuses.map(bonus => ({ id: bonus.id, kind: bonus.kind, n: bonus.n, label: bonusLabel(bonus), state: bonusState(match, bonus, final) }));
