// The campaign: six worlds of five levels, the fifth of each a boss. Levels are plain data. `levelConfig`
// turns one into a match config, so the same level always plays the same way for a seed.
import { PALETTES } from '#sim/wardrobe';

const INF = Infinity;

const CLASSIC = { rocket: INF, grenade: INF, shotgun: INF };
const KITS = {
  basic: { rocket: INF, grenade: INF },
  classic: CLASSIC,
  forest: { ...CLASSIC, cluster: 3, mine: 3, bison: 2 },
  dunes: { ...CLASSIC, cluster: 3, mine: 3, bison: 2, dynamite: 3, airstrike: 2, haymaker: INF },
  peaks: { ...CLASSIC, cluster: 3, mine: 3, bison: 2, dynamite: 3, airstrike: 2, haymaker: INF, plank: 5, drill: 3 },
  forge: { ...CLASSIC, cluster: 4, mine: 3, bison: 2, dynamite: 3, airstrike: 2, haymaker: INF, plank: 5, drill: 3, warp: 3 },
  moon: { ...CLASSIC, cluster: 4, mine: 3, bison: 2, dynamite: 3, airstrike: 2, haymaker: INF, plank: 5, drill: 3, warp: 3, seeker: 3 },
};

export const WORLDS = [
  {
    id: 'meadow', name: 'Podlasie Meadows', theme: 'meadow', accent: '#86d957', kit: 'classic',
    blurb: 'Birches, windmills and a sleepy river. A gentle place to learn the ropes.',
    world: { water: 'water', gravity: 1, friction: 1, windMax: 3 },
  },
  {
    id: 'forest', name: 'Białowieża Forest', theme: 'forest', accent: '#4fc3a1', kit: 'forest',
    blurb: 'Ancient pines, fireflies and mines under the roots. Seed bombs and bison join the fight.',
    world: { water: 'water', gravity: 1, friction: 1, windMax: 3 },
  },
  {
    id: 'desert', name: 'Amber Dunes', theme: 'desert', accent: '#f0b24a', kit: 'dunes',
    blurb: 'Sandstone mesas, cactus and a hot, gusty wind. Dynamite and raids change the rules.',
    world: { water: 'water', gravity: 1, friction: 1, windMax: 4 },
  },
  {
    id: 'frozen', name: 'Frozen Peaks', theme: 'frozen', accent: '#8fd3ff', kit: 'peaks',
    blurb: 'Sharp summits under the aurora. The ice is slippery: bridge the chasms with planks.',
    world: { water: 'water', gravity: 1, friction: 0.12, windMax: 3 },
  },
  {
    id: 'forge', name: 'Forge of Fire', theme: 'forge', accent: '#ff7a3d', kit: 'forge',
    blurb: 'Basalt islands in a lava sea. Fall in and you are gone, and the lava keeps rising.',
    world: { water: 'lava', gravity: 1, friction: 1, windMax: 3 },
  },
  {
    id: 'moon', name: 'Moon Base', theme: 'moon', accent: '#b9a6ff', kit: 'moon',
    blurb: 'Low gravity, long flights and an Earth-lit sky. Seeker missiles finally earn their keep.',
    world: { water: 'void', gravity: 0.45, friction: 1, windMax: 2 },
  },
];

const spread = (n, from = 0.14, to = 0.86) => Array.from({ length: n }, (_, i) => Math.round((from + ((to - from) * i) / Math.max(1, n - 1)) * 1000) / 1000);
const barrels = (xs, target = true) => xs.map(x => ({ type: 'barrel', x, target }));
const crate = (x, kind = 'health', weapon = null) => ({ type: 'crate', x, kind, weapon, amount: kind === 'health' ? 30 : 1, hp: 999 });
const mines = xs => xs.map(x => ({ type: 'mine', x }));
const enemy = (size, difficulty, extra = {}) => ({ size, difficulty, hp: 100, ...extra });
const boss = (name, hp, scale, resist, hat, minions = 1, difficulty = 'normal') => enemy(1 + minions, difficulty, {
  name, worms: [{ name, hp, scale, resist, boss: true, hat }],
});

const NO_LOSS = { id: 'noLoss', kind: 'noLoss', n: 0 };
const bonus = (kind, n) => ({ id: `${kind}${n}`, kind, n });

export const LEVELS = [
  // World 1 · Podlasie Meadows
  {
    name: 'Fresh Start', blurb: 'A friendly duel on a calm island. Learn to aim, charge and fire.',
    map: { recipe: 'island', seed: 11 }, player: { size: 2 }, enemies: [enemy(1, 'easy', { hp: 70 })],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('turns', 6)], rules: { windMax: 0, windFixed: 0 }, crates: null,
    kit: 'basic', hints: ['Move with ← →, aim with ↑ ↓.', 'Hold Space to charge, release to fire.', 'Knock the enemy into the sea or blast it away.'],
  },
  {
    name: 'Thunder Hill', blurb: 'A breeze picks up. Watch the wind gauge and lead your shots.',
    map: { recipe: 'valley', seed: 3 }, player: { size: 3 }, enemies: [enemy(2, 'easy')],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('shots', 10)], rules: { windMax: 3 }, crates: { chance: 0.25 },
    hints: ['Wind bends rockets. The gauge shows where it blows.', 'Grenades bounce: press [ or ] to change the fuse.'],
  },
  {
    name: 'Supply Run', blurb: 'Crates are scattered around the island. Grab three before the rivals do.',
    map: { recipe: 'island', seed: 5 }, player: { size: 3 }, enemies: [enemy(2, 'easy')],
    objective: { kind: 'crates', count: 3, limit: 14 }, bonuses: [bonus('turns', 9), bonus('health', 60)], rules: { windMax: 2 },
    crates: { chance: 0.4 }, objects: [crate(0.3, 'health'), crate(0.5, 'weapon', 'cluster'), crate(0.68, 'health'), crate(0.86, 'weapon', 'dynamite')],
    hints: ['Walk onto a crate to collect it.', 'Crates parachute in every round, too.'],
  },
  {
    name: 'Barrel Bash', blurb: 'Explosive barrels everywhere. Blow up all six with a limited number of shots.',
    map: { recipe: 'island', seed: 8 }, player: { size: 3 }, enemies: [enemy(1, 'easy', { hp: 60 })],
    objective: { kind: 'targets', shots: 9, limit: 12 }, bonuses: [NO_LOSS, bonus('shots', 6)], rules: { windMax: 2 }, crates: null,
    objects: barrels(spread(6, 0.1, 0.9)),
  },
  {
    name: 'Mole King', blurb: 'The Mole King has dug in on his hill. He hits hard and shrugs off blasts.',
    map: { recipe: 'river', seed: 7 }, player: { size: 3 }, enemies: [boss('Mole King', 220, 1.9, 1.6, 'crown', 1, 'easy')],
    objective: { kind: 'boss' }, bonuses: [NO_LOSS, bonus('turns', 10)], rules: { windMax: 3 }, crates: { chance: 0.3 },
  },
  // World 2 · Białowieża Forest
  {
    name: 'Mushroom Trail', blurb: 'Seed bombs split into five bomblets: great against wormlings in cover.',
    map: { recipe: 'valley', seed: 21 }, player: { size: 3 }, enemies: [enemy(3, 'easy')],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('turns', 10)], rules: { windMax: 3 }, crates: { chance: 0.3 },
    hints: ['Press 4 for the Seed Bomb. It splits when its fuse runs out.'],
  },
  {
    name: 'Hollow Oak', blurb: 'Caves and tunnels, and someone has planted mines. Watch your step.',
    map: { recipe: 'caverns', seed: 22 }, player: { size: 3 }, enemies: [enemy(2, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('health', 50), bonus('shots', 16)], rules: { windMax: 2 }, crates: { chance: 0.3 },
    objects: mines([0.3, 0.42, 0.6, 0.72]),
  },
  {
    name: 'Bison Pass', blurb: 'A river splits the forest. Send the bison across, or push them into the water.',
    map: { recipe: 'river', seed: 23 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('splash', 1), NO_LOSS], rules: { windMax: 3 }, crates: { chance: 0.3 },
    hints: ['The Bison Charge runs along the ground and explodes on contact.'],
  },
  {
    name: 'Long Night', blurb: 'The pack is closing in. Survive eight rounds until the sun comes up.',
    map: { recipe: 'cliffs', seed: 24 }, player: { size: 3, hp: 120 }, enemies: [enemy(4, 'normal')],
    objective: { kind: 'survive', rounds: 8 }, bonuses: [NO_LOSS, bonus('health', 60)], rules: { windMax: 3 }, crates: { chance: 0.45 },
  },
  {
    name: 'Forest Warden', blurb: 'The Warden guards the oldest oak. Bring everything you have.',
    map: { recipe: 'caverns', seed: 25 }, player: { size: 3 }, enemies: [boss('Forest Warden', 260, 2, 1.7, 'viking', 2, 'normal')],
    objective: { kind: 'boss' }, bonuses: [NO_LOSS, bonus('shots', 22)], rules: { windMax: 3 }, crates: { chance: 0.35 },
  },
  // World 3 · Amber Dunes
  {
    name: 'Mesa Duel', blurb: 'Flat-topped mesas and a hot desert wind. Mind the drops.',
    map: { recipe: 'mesas', seed: 31 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('turns', 10)], rules: { windMax: 4 }, crates: { chance: 0.3 },
  },
  {
    name: 'Dynamite Alley', blurb: 'Drop a Powder Keg, then run. The blast is huge and the fuse is short.',
    map: { recipe: 'mesas', seed: 32 }, player: { size: 3 }, enemies: [enemy(4, 'normal', { hp: 90 })],
    objective: { kind: 'eliminate' }, bonuses: [bonus('shots', 12), bonus('health', 50)], rules: { windMax: 3 }, crates: { chance: 0.3 },
    hints: ['Dynamite is dropped at your feet: retreat straight away.'],
  },
  {
    name: 'Oasis Raid', blurb: 'Raiders are after the oasis crates. Collect five before the time runs out.',
    map: { recipe: 'island', seed: 33 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'crates', count: 5, limit: 14 }, bonuses: [bonus('turns', 10), bonus('health', 50)], rules: { windMax: 3 }, crates: { chance: 0.6 },
    objects: [crate(0.22, 'health'), crate(0.4, 'weapon', 'airstrike'), crate(0.58, 'weapon', 'dynamite'), crate(0.74, 'health'), crate(0.9, 'weapon', 'cluster')],
  },
  {
    name: 'Sandstorm', blurb: 'A howling gale. Aim into the wind, and send the enemy into the sea.',
    map: { recipe: 'cliffs', seed: 34 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('splash', 2), NO_LOSS], rules: { windMax: 6 }, crates: { chance: 0.3 },
    hints: ['The Stork Raid drops five bombs along a line: click the map to call it.'],
  },
  {
    name: 'Sand Pharaoh', blurb: 'The Pharaoh sits on his mesa, guarded by two mummified wormlings.',
    map: { recipe: 'mesas', seed: 35 }, player: { size: 3 }, enemies: [boss('Sand Pharaoh', 300, 2, 1.8, 'crown', 2, 'normal')],
    objective: { kind: 'boss' }, bonuses: [NO_LOSS, bonus('turns', 12)], rules: { windMax: 4 }, crates: { chance: 0.35 },
  },
  // World 4 · Frozen Peaks
  {
    name: 'Slippery Slopes', blurb: 'Ice everywhere: wormlings slide after every step and every blast.',
    map: { recipe: 'peaks', seed: 41 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('turns', 12)], rules: { windMax: 3 }, crates: { chance: 0.3 },
  },
  {
    name: 'Ice Bridge', blurb: 'A chasm splits the range. Lay planks to cross it, or dig around.',
    map: { recipe: 'peaks', seed: 42, options: { gap: 120 } }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('health', 50), bonus('turns', 14)], rules: { windMax: 3 }, crates: { chance: 0.3 },
    hints: ['Select the Plank, click within reach and use ↑ ↓ to turn it.'],
  },
  {
    name: 'Avalanche', blurb: 'Loose barrels are perched on the slopes. Bring down all eight.',
    map: { recipe: 'peaks', seed: 43 }, player: { size: 3 }, enemies: [enemy(2, 'normal')],
    objective: { kind: 'targets', shots: 12, limit: 14 }, bonuses: [NO_LOSS, bonus('shots', 9)], rules: { windMax: 3 }, crates: null,
    objects: barrels(spread(8, 0.08, 0.92)),
  },
  {
    name: 'Aurora Brawl', blurb: 'Three teams, one battlefield, and nobody is your friend.',
    map: { recipe: 'archipelago', seed: 44 }, player: { size: 3 }, enemies: [enemy(3, 'normal'), enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('health', 40), bonus('splash', 2)], rules: { windMax: 3 }, crates: { chance: 0.4 },
  },
  {
    name: 'Frost Giant', blurb: 'The Giant towers over the pass. Ice is slippery for him, too.',
    map: { recipe: 'peaks', seed: 45 }, player: { size: 3 }, enemies: [boss('Frost Giant', 340, 2.1, 1.8, 'viking', 2, 'normal')],
    objective: { kind: 'boss' }, bonuses: [NO_LOSS, bonus('shots', 24)], rules: { windMax: 3 }, crates: { chance: 0.35 },
  },
  // World 5 · Forge of Fire
  {
    name: 'Lava Lakes', blurb: 'Fall into the lava and you are gone. Use it against them.',
    map: { recipe: 'forge', seed: 51 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('splash', 2)], rules: { windMax: 3 }, crates: { chance: 0.3 },
  },
  {
    name: 'Rising Heat', blurb: 'The lava is rising every round from the very start.',
    map: { recipe: 'forge', seed: 52 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('turns', 9), bonus('health', 50)], rules: { windMax: 3, suddenDeath: 2, rise: 18 }, crates: { chance: 0.3 },
    hints: ['Warp jumps you to any free spot, but it ends your turn.'],
  },
  {
    name: 'Ember Raid', blurb: 'Collect four crates from the basalt islands. Some are guarded by mines.',
    map: { recipe: 'forge', seed: 53 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'crates', count: 4, limit: 14 }, bonuses: [bonus('turns', 10), NO_LOSS], rules: { windMax: 3 }, crates: { chance: 0.5 },
    objects: [crate(0.2, 'health'), crate(0.38, 'weapon', 'warp'), crate(0.62, 'health'), crate(0.8, 'weapon', 'dynamite'), ...mines([0.34, 0.66])],
  },
  {
    name: 'Foundry', blurb: 'Barrels chain into each other. One lucky shot can clear a whole row.',
    map: { recipe: 'caverns', seed: 54 }, player: { size: 3 }, enemies: [enemy(2, 'normal')],
    objective: { kind: 'targets', shots: 10, limit: 14 }, bonuses: [NO_LOSS, bonus('shots', 6)], rules: { windMax: 2 }, crates: null,
    objects: [...barrels(spread(5, 0.1, 0.9)), ...barrels([0.23, 0.24, 0.25, 0.63, 0.64, 0.65], false)],
  },
  {
    name: 'Lava Wyrm', blurb: 'The Wyrm rises from the furnace. Keep your distance, and your feet dry.',
    map: { recipe: 'forge', seed: 55 }, player: { size: 3 }, enemies: [boss('Lava Wyrm', 380, 2.2, 1.9, 'wizard', 2, 'hard')],
    objective: { kind: 'boss' }, bonuses: [NO_LOSS, bonus('turns', 14)], rules: { windMax: 3, suddenDeath: 8 }, crates: { chance: 0.4 },
  },
  // World 6 · Moon Base
  {
    name: 'Low Gravity 101', blurb: 'Everything flies further and falls slower. Rockets barely need aiming.',
    map: { recipe: 'craters', seed: 61 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [NO_LOSS, bonus('turns', 10)], rules: { windMax: 2 }, crates: { chance: 0.3 },
  },
  {
    name: 'Crater Rim', blurb: 'A giant crater separates the bases. Seeker missiles curve to a marked target.',
    map: { recipe: 'craters', seed: 62 }, player: { size: 3 }, enemies: [enemy(4, 'normal')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('health', 50), bonus('shots', 16)], rules: { windMax: 2 }, crates: { chance: 0.3 },
    hints: ['Seeker: click a target point, then fire. It homes in on the spot.'],
  },
  {
    name: 'Dish Defence', blurb: 'Rogue dishes have to go. Destroy all six, and watch the low gravity.',
    map: { recipe: 'craters', seed: 63 }, player: { size: 3 }, enemies: [enemy(3, 'normal')],
    objective: { kind: 'targets', shots: 10, limit: 14 }, bonuses: [NO_LOSS, bonus('shots', 7)], rules: { windMax: 2 }, crates: null,
    objects: barrels(spread(6, 0.1, 0.9)),
  },
  {
    name: 'Eclipse', blurb: 'Four against four, and the enemy is sharp. The toughest skirmish yet.',
    map: { recipe: 'cliffs', seed: 64 }, player: { size: 4 }, enemies: [enemy(4, 'hard')],
    objective: { kind: 'eliminate' }, bonuses: [bonus('health', 40), bonus('turns', 16)], rules: { windMax: 3 }, crates: { chance: 0.4 },
  },
  {
    name: 'The Overworm', blurb: 'The final boss. Everything you have learned, in one fight.',
    map: { recipe: 'craters', seed: 65 }, player: { size: 4 }, enemies: [boss('The Overworm', 400, 2.3, 1.8, 'astronaut', 2, 'hard')],
    objective: { kind: 'boss' }, bonuses: [NO_LOSS, bonus('turns', 16)], rules: { windMax: 3 }, crates: { chance: 0.4 },
  },
].map((level, index) => ({ id: index + 1, world: Math.floor(index / 5), boss: index % 5 === 4, ...level }));

export const levelById = id => LEVELS.find(level => level.id === id) ?? null;
export const worldLevels = world => LEVELS.filter(level => level.world === world);

// Builds the match config for a level. `hat` and `palette` are cosmetics; they never change the rules.
export function levelConfig(level, { hat = 'bandana', palette = 0, width = 2000 } = {}) {
  const world = WORLDS[level.world];
  const arsenal = () => ({ ...KITS[level.kit ?? world.kit] });
  const colors = PALETTES.map(p => p.id).filter(id => id !== palette);
  return {
    seed: level.map.seed * 7 + level.id,
    theme: world.theme,
    map: { recipe: level.map.recipe, seed: level.map.seed, options: level.map.options },
    world: { ...world.world, ...level.rules },
    turnTime: level.turnTime ?? 45,
    crates: level.crates ?? null,
    objective: level.objective,
    teams: [
      { name: PALETTES[palette].name, color: palette, controller: 'human', hp: level.player.hp ?? 100, size: level.player.size, arsenal: arsenal(), hat },
      ...level.enemies.map((e, i) => ({
        name: e.name ?? PALETTES[colors[i]].name, color: colors[i], controller: 'cpu', difficulty: e.difficulty, hp: e.hp, size: e.size,
        arsenal: arsenal(), worms: e.worms, hat: ['beanie', 'pirate', 'chef'][i],
      })),
    ],
    objects: (level.objects ?? []).map(o => ({ ...o, x: Math.round(o.x * width) })),
    bonuses: level.bonuses,
  };
}
