// Small seeded generator (mulberry32). The state is a plain number so a match can be saved or replayed.
export function createRng(seed = 1) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (low, high) => low + next() * (high - low),
    int: count => Math.floor(next() * count),
    chance: probability => next() < probability,
    pick: list => list[Math.floor(next() * list.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
    get state() { return state; },
    set state(value) { state = value >>> 0; },
  };
}

export function hashSeed(...parts) {
  let hash = 2166136261;
  for (const part of parts) {
    for (const char of String(part)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    hash = Math.imul(hash ^ 0x9e37, 16777619);
  }
  return hash >>> 0;
}
