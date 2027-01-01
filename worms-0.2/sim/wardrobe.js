// Cosmetics: hats and team palettes. They are bought with coins and never change gameplay.
export const HATS = [
  { id: 'bandana', icon: '🎀', name: 'Bandana', price: 0 },
  { id: 'beanie', icon: '🧢', name: 'Beanie', price: 40 },
  { id: 'helmet', icon: '⛑️', name: 'Helmet', price: 60 },
  { id: 'cowboy', icon: '🤠', name: 'Cowboy hat', price: 80 },
  { id: 'chef', icon: '👨‍🍳', name: 'Chef hat', price: 80 },
  { id: 'party', icon: '🥳', name: 'Party hat', price: 100 },
  { id: 'flower', icon: '🌸', name: 'Flower crown', price: 120 },
  { id: 'pirate', icon: '🏴‍☠️', name: 'Pirate hat', price: 160 },
  { id: 'viking', icon: '🛡️', name: 'Viking helm', price: 200 },
  { id: 'wizard', icon: '🧙', name: 'Wizard hat', price: 240 },
  { id: 'astronaut', icon: '🧑‍🚀', name: 'Space helmet', price: 280 },
  { id: 'crown', icon: '👑', name: 'Crown', price: 300 },
];

// The first four are the classic team colours; Azure and Lime are the colour-blind-safe pair.
export const PALETTES = [
  { id: 0, name: 'Coral', price: 0 },
  { id: 1, name: 'Teal', price: 0 },
  { id: 2, name: 'Gold', price: 30 },
  { id: 3, name: 'Violet', price: 30 },
  { id: 4, name: 'Azure', price: 60 },
  { id: 5, name: 'Lime', price: 60 },
];

export const priceOf = (kind, id) => (kind === 'hat' ? HATS.find(h => h.id === id) : PALETTES.find(p => p.id === id))?.price ?? null;

export function owns(profile, kind, id) {
  return (kind === 'hat' ? profile.hats : profile.palettes).includes(id);
}

// Buys an item. Returns the new profile, or null when it is unknown, already owned or too expensive.
export function buy(profile, kind, id) {
  const price = priceOf(kind, id);
  if (price === null || owns(profile, kind, id) || profile.coins < price) return null;
  const key = kind === 'hat' ? 'hats' : 'palettes';
  return { ...profile, coins: profile.coins - price, [key]: [...profile[key], id] };
}

export function equip(profile, kind, id) {
  if (!owns(profile, kind, id)) return null;
  return kind === 'hat' ? { ...profile, hat: id } : { ...profile, palette: id };
}
