// Objectives decide when a match is won or lost. Elimination is the default; levels add more kinds.
export function aliveTeams(match) {
  return match.teams.filter(team => team.worms.some(id => match.worms[id].alive));
}

export function teamHealth(match, teamIndex) {
  return match.teams[teamIndex].worms.reduce((sum, id) => sum + (match.worms[id].alive ? match.worms[id].hp : 0), 0);
}

// Returns null while the match goes on, or { winner, reason } (winner null is a draw).
export function checkObjective(match) {
  const alive = aliveTeams(match);
  if (alive.length === 0) return { winner: null, reason: 'draw' };
  if (alive.length === 1) return { winner: alive[0].index, reason: 'last-team' };
  return null;
}
