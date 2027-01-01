// Data for every tool. Behaviour lives in match.js; this file is what the AI, HUD and tests read.
// mode: how the tool is used ('charge' hold-and-release, 'instant' on press, 'drop' placed at the feet,
// 'target' click a spot on the map). attack tools start the retreat timer; utility tools do not.
export const WEAPONS = {
  rocket: {
    id: 'rocket', name: 'Rocket Launcher', group: 'explosive', mode: 'charge', attack: true,
    speed: [150, 640], gravity: 0.55, wind: 1, blast: { radius: 56, damage: 50, push: 330 }, order: 1,
    note: 'Wind curves it. Explodes on contact.',
  },
  grenade: {
    id: 'grenade', name: 'Frag Grenade', group: 'explosive', mode: 'charge', attack: true, fuse: [1, 5, 3],
    speed: [90, 520], gravity: 1, restitution: 0.55, blast: { radius: 52, damage: 45, push: 300 }, order: 2,
    note: 'Bounces. Set the fuse with [ and ].',
  },
  shotgun: {
    id: 'shotgun', name: 'Scatter Gun', group: 'bullet', mode: 'instant', attack: true, shots: 2,
    range: 230, damage: 25, push: 140, order: 3,
    note: 'Two quick shots. Stopped by terrain.',
  },
  cluster: {
    id: 'cluster', name: 'Seed Bomb', group: 'explosive', mode: 'charge', attack: true, fuse: [1, 5, 3],
    speed: [90, 500], gravity: 1, restitution: 0.45, bomblets: 5,
    blast: { radius: 26, damage: 22, push: 190 }, order: 4,
    note: 'Bounces, then bursts into five bomblets.',
  },
  dynamite: {
    id: 'dynamite', name: 'Powder Keg', group: 'explosive', mode: 'drop', attack: true, fuse: [4, 4, 4],
    blast: { radius: 92, damage: 80, push: 420 }, order: 5,
    note: 'Dropped at your feet. Run!',
  },
  mine: {
    id: 'mine', name: 'Trip Mine', group: 'explosive', mode: 'drop', attack: true,
    arm: 1.5, trigger: 26, delay: 0.7, blast: { radius: 60, damage: 50, push: 300 }, order: 6,
    note: 'Arms after a moment, then waits.',
  },
  seeker: {
    id: 'seeker', name: 'Seeker Missile', group: 'explosive', mode: 'target', attack: true,
    speed: 300, turn: 3.2, blast: { radius: 50, damage: 45, push: 300 }, order: 7,
    note: 'Mark a spot, then fire. It homes towards it.',
  },
  airstrike: {
    id: 'airstrike', name: 'Stork Raid', group: 'explosive', mode: 'target', attack: true, clickFires: true,
    bombs: 5, spacing: 46, blast: { radius: 40, damage: 34, push: 240 }, order: 8,
    note: 'Mark a spot. Five bombs fall along a line.',
  },
  bison: {
    id: 'bison', name: 'Bison Charge', group: 'explosive', mode: 'instant', attack: true,
    speed: 82, life: 6, blast: { radius: 70, damage: 60, push: 360 }, order: 9,
    note: 'Runs along the ground and explodes on contact.',
  },
  haymaker: {
    id: 'haymaker', name: 'Haymaker', group: 'melee', mode: 'instant', attack: true,
    reach: 22, damage: 15, push: 330, order: 10,
    note: 'A punch that sends things flying.',
  },
  drill: {
    id: 'drill', name: 'Burrow Drill', group: 'utility', mode: 'instant', attack: false,
    length: 120, radius: 11, order: 11,
    note: 'Tunnels forward along your aim.',
  },
  warp: {
    id: 'warp', name: 'Warp', group: 'utility', mode: 'target', attack: true, endsTurn: true, clickFires: true, order: 12,
    note: 'Jump to a free spot. Ends your turn.',
  },
  plank: {
    id: 'plank', name: 'Plank', group: 'utility', mode: 'target', attack: false, clickFires: true,
    length: 72, thickness: 8, reach: 180, order: 13,
    note: 'Lay a bridge. Aim keys rotate it.',
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS).sort((a, b) => WEAPONS[a].order - WEAPONS[b].order);

const INF = Infinity;
export const ARSENALS = {
  classic: { rocket: INF, grenade: INF, shotgun: INF },
  everything: {
    rocket: INF, grenade: INF, shotgun: INF, cluster: 3, dynamite: 2, mine: 3, seeker: 2,
    airstrike: 1, bison: 2, haymaker: INF, drill: 3, warp: 2, plank: 5,
  },
  explosive: { rocket: INF, grenade: INF, cluster: 3, dynamite: 2, mine: 3, seeker: 2, airstrike: 1, bison: 2 },
  minimal: { rocket: INF, grenade: INF },
};

export const isCharged = id => WEAPONS[id]?.mode === 'charge';

export function shotSpeed(weapon, power) {
  const [low, high] = weapon.speed;
  return low + (high - low) * Math.max(0, Math.min(1, power));
}
