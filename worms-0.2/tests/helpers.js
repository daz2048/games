import { createMatch, neutralInput, step } from '../sim/match.js';
import { createTerrain, fillRect, takeDirty } from '../sim/terrain.js';

// A flat island 1200 wide with the sea at y = 700 and no wind or crates, for controlled experiments.
export function arena({ top = 500, left = 100, right = 1100, world = {}, extra, teams, config = {} } = {}) {
  const t = createTerrain(1200, 800);
  fillRect(t, left, top, right, 800);
  extra?.(t);
  takeDirty(t);
  const match = createMatch({
    seed: 1, map: { terrain: t, waterY: 700 }, world: { windFixed: 0, ...world }, crates: null,
    teams: teams ?? [{ size: 1, controller: 'human' }, { size: 1, controller: 'cpu' }], ...config,
  });
  return match;
}

export function run(match, ticks, input = neutralInput()) {
  for (let i = 0; i < ticks; i++) step(match, input);
}

export const hold = flags => ({ ...neutralInput(), ...flags });
