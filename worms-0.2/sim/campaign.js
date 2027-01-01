// Campaign rules: stars, coins, unlocks and progress. Every function is pure: it returns a new profile.
import { LEVELS, WORLDS, levelById } from '#sim/levels';
import { PLAYER, bonusStatus } from '#sim/objectives';

export const COINS = { base: 10, bonus: 5, kill: 3, firstClear: 20, firstBoss: 100 };

// Scores a finished level match: stars (1 for the win plus 1 per bonus goal) and the coins it earns.
export function evaluate(match, level) {
  const won = match.result?.winner === PLAYER;
  const bonuses = bonusStatus(match, level.bonuses, true).map(b => ({ ...b, state: won ? b.state : 'failed' }));
  const met = bonuses.filter(b => b.state === 'ok').length;
  const { kills, turns } = match.teams[PLAYER].stats;
  return {
    level: level.id, won, reason: match.result?.reason ?? null, stars: won ? 1 + met : 0, bonuses, kills, turns,
    coins: won ? COINS.base + COINS.bonus * met + COINS.kill * kills : 0,
  };
}

export const starsOf = (profile, id) => profile.levels[id]?.stars ?? 0;
export const isCleared = (profile, id) => starsOf(profile, id) > 0;
export const isUnlocked = (profile, id) => id === 1 || isCleared(profile, id - 1);
export const totalStars = profile => LEVELS.reduce((sum, level) => sum + starsOf(profile, level.id), 0);
export const maxStars = () => LEVELS.length * 3;

export function worldProgress(profile, world) {
  const levels = LEVELS.filter(level => level.world === world);
  return {
    stars: levels.reduce((sum, level) => sum + starsOf(profile, level.id), 0), max: levels.length * 3,
    cleared: levels.filter(level => isCleared(profile, level.id)).length, total: levels.length,
    unlocked: isUnlocked(profile, levels[0].id),
  };
}

// The level to offer next: the one after `id` when it is open, otherwise the first level not cleared yet.
export function nextLevel(profile, id) {
  if (id < LEVELS.length && isUnlocked(profile, id + 1)) return id + 1;
  return LEVELS.find(level => isUnlocked(profile, level.id) && !isCleared(profile, level.id))?.id ?? null;
}

// Where "Continue" should lead: the first open level that is not cleared yet (the last level once all are).
export const resumeLevel = profile => (LEVELS.find(level => isUnlocked(profile, level.id) && !isCleared(profile, level.id)) ?? LEVELS.at(-1)).id;

// Applies a finished attempt. Returns { profile, coins, firstClear, improved } where `coins` is the total gained.
export function applyResult(profile, outcome) {
  const level = levelById(outcome.level);
  const before = profile.levels[outcome.level] ?? { stars: 0, clears: 0, tries: 0 };
  const entry = { ...before, tries: before.tries + 1 };
  const next = { ...profile, levels: { ...profile.levels }, stats: { matches: profile.stats.matches + 1, wins: profile.stats.wins } };
  let coins = 0;
  let firstClear = false;
  if (outcome.won) {
    firstClear = before.stars === 0;
    entry.clears = before.clears + 1;
    entry.stars = Math.max(before.stars, outcome.stars);
    coins = outcome.coins + (firstClear ? COINS.firstClear + (level.boss ? COINS.firstBoss : 0) : 0);
    next.coins = profile.coins + coins;
    next.stats.wins++;
  }
  next.levels[outcome.level] = entry;
  return { profile: next, coins, firstClear, improved: outcome.won && entry.stars > before.stars };
}

export const worldOf = level => WORLDS[level.world];
