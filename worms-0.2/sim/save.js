// The saved profile: campaign progress, coins, cosmetics and settings. It lives under one browser storage key and
// is validated on load, so a damaged or outdated save can never break the game. Storage is passed in.
import { HATS, PALETTES } from '#sim/wardrobe';

export const STORAGE_KEY = 'gry_worms_0_2';
export const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS = {
  quality: 'auto', sound: true, motion: 'auto', aim: 'short', touch: 'auto', markers: true, fps: false,
};

const CHOICES = {
  quality: ['auto', 'high', 'medium', 'low'],
  motion: ['auto', 'reduced', 'full'],
  aim: ['off', 'short', 'long'],
  touch: ['auto', 'on', 'off'],
};

export function defaultProfile() {
  return {
    v: SAVE_VERSION, levels: {}, coins: 0, hats: ['bandana'], palettes: [0, 1], hat: 'bandana', palette: 0,
    settings: { ...DEFAULT_SETTINGS }, stats: { matches: 0, wins: 0 },
  };
}

const count = (value, max = 1e9) => (Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);

// Keeps what is valid in `raw` and falls back to defaults for the rest.
export function sanitizeProfile(raw) {
  const profile = defaultProfile();
  if (!raw || typeof raw !== 'object' || raw.v !== SAVE_VERSION) return profile;
  for (const [key, entry] of Object.entries(raw.levels ?? {})) {
    const id = Number(key);
    if (!Number.isInteger(id) || id < 1 || id > 30 || !entry || typeof entry !== 'object') continue;
    profile.levels[id] = { stars: count(entry.stars, 3), clears: count(entry.clears), tries: count(entry.tries) };
  }
  profile.coins = count(raw.coins);
  const hatIds = new Set(HATS.map(h => h.id));
  const paletteIds = new Set(PALETTES.map(p => p.id));
  profile.hats = [...new Set(['bandana', ...(Array.isArray(raw.hats) ? raw.hats : []).filter(id => hatIds.has(id))])];
  profile.palettes = [...new Set([0, 1, ...(Array.isArray(raw.palettes) ? raw.palettes : []).filter(id => paletteIds.has(id))])];
  profile.hat = profile.hats.includes(raw.hat) ? raw.hat : 'bandana';
  profile.palette = profile.palettes.includes(raw.palette) ? raw.palette : 0;
  const settings = raw.settings ?? {};
  for (const [key, options] of Object.entries(CHOICES)) if (options.includes(settings[key])) profile.settings[key] = settings[key];
  for (const key of ['sound', 'markers', 'fps']) if (typeof settings[key] === 'boolean') profile.settings[key] = settings[key];
  profile.stats = { matches: count(raw.stats?.matches), wins: count(raw.stats?.wins) };
  return profile;
}

export function loadProfile(storage) {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    return text ? sanitizeProfile(JSON.parse(text)) : defaultProfile();
  } catch {
    return defaultProfile();
  }
}

// Returns false when the browser refuses (private mode, quota): the game carries on without saving.
export function saveProfile(storage, profile) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
