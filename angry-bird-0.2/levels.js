(function (root) {
  'use strict';

  const WORLD = { width: 960, height: 540, ground: 480 };
  const SLING = { x: 150, y: 372, maxPull: 90, power: 0.17 };

  const MATERIALS = {
    wood: { hp: 70, density: 0.0016, friction: 0.6, restitution: 0.1, color: 0xc98a45, edge: 0x6d4421 },
    stone: { hp: 200, density: 0.0016, friction: 0.4, restitution: 0.05, color: 0x9ba3a8, edge: 0x4b5258 },
    glass: { hp: 28, density: 0.0009, friction: 0.3, restitution: 0.1, color: 0xa8e6f2, edge: 0x4a9bb0 },
  };

  const BIRDS = {
    red: { name: 'Red', radius: 16, density: 0.004, color: 0xd9412f, ability: 'None' },
    blue: { name: 'Blue', radius: 12, density: 0.004, color: 0x3a8bd8, ability: 'Tap to split in three' },
    yellow: { name: 'Yellow', radius: 15, density: 0.004, color: 0xf2c230, ability: 'Tap for a speed boost' },
    black: { name: 'Black', radius: 19, density: 0.005, color: 0x2e2f36, ability: 'Tap to explode' },
    treasure: { name: 'Treasure', radius: 17, density: 0.005, color: 0xffc933, ability: 'Every power at once and a Golden Storm that always wins' },
  };

  const PIG = { hp: 25, bigHp: 100, density: 0.0012, radius: 22, bigRadius: 32 };
  const BOSSES = {
    iron: { name: 'Iron Boar', radius: 40, hp: 200 },
    crystal: { name: 'Crystal Boar', radius: 44, hp: 240 },
    king: { name: 'Boar King', radius: 48, hp: 250 },
  };

  class Builder {
    constructor() {
      this.blocks = [];
      this.pigs = [];
    }

    // Lowest (largest y) surface that something placed at this x range can rest on.
    top(left, right) {
      let top = WORLD.ground;
      for (const item of this.blocks.concat(this.pigs)) {
        const half = item.w / 2;
        if (item.x + half > left && item.x - half < right) top = Math.min(top, item.y - item.h / 2);
      }
      return top;
    }

    block(material, x, w, h) {
      const y = this.top(x - w / 2, x + w / 2) - h / 2;
      this.blocks.push({ m: material, x, y, w, h });
      return this;
    }

    post(material, x, h = 80) { return this.block(material, x, 20, h); }
    beam(material, x, w = 100) { return this.block(material, x, w, 20); }
    cube(material, x, size = 40) { return this.block(material, x, size, size); }

    pig(x, big = false) {
      const r = big ? PIG.bigRadius : PIG.radius;
      const y = this.top(x - r, x + r) - r;
      this.pigs.push({ x, y, r, w: r * 2, h: r * 2, big });
      return this;
    }

    boss(type, x) {
      const r = BOSSES[type].radius;
      this.pigs.push({ x, y: this.top(x - r, x + r) - r, r, w: r * 2, h: r * 2, big: false, boss: type });
      return this;
    }
  }

  const LEVELS = [
    { name: 'First Flight', birds: ['red', 'red', 'red'], build: L => {
      L.pig(700).cube('wood', 780);
    } },
    { name: 'Wooden Porch', birds: ['red', 'red', 'red'], build: L => {
      L.post('wood', 660).post('wood', 740).beam('wood', 700, 110).pig(700);
    } },
    { name: 'Two Neighbours', birds: ['red', 'red', 'red'], build: L => {
      L.pig(620).cube('wood', 690).pig(760);
    } },
    { name: 'Crate Tower', birds: ['red', 'red', 'red'], build: L => {
      L.cube('wood', 740).cube('wood', 740).cube('wood', 740).pig(740);
    } },
    { name: 'Glass House', birds: ['red', 'blue', 'red'], build: L => {
      L.post('glass', 640).post('glass', 760).pig(700).beam('glass', 700, 150).pig(700);
    } },
    { name: 'Split Decision', birds: ['red', 'blue', 'blue'], build: L => {
      L.pig(620).pig(740).pig(860).post('wood', 680, 60).post('wood', 800, 60);
    } },
    { name: 'Stone Shield', birds: ['red', 'yellow', 'yellow', 'black'], build: L => {
      L.post('stone', 640, 120).post('wood', 700, 80).post('wood', 800, 80).pig(750)
        .beam('wood', 750, 140).pig(900);
    } },
    { name: 'Rickety Bridge', birds: ['red', 'yellow', 'blue', 'black'], build: L => {
      L.pig(660).pig(840).post('wood', 700, 100).post('wood', 800, 100).beam('wood', 750, 140).pig(750);
    } },
    { name: 'Crate Pyramid', birds: ['red', 'red', 'yellow', 'blue'], build: L => {
      L.cube('wood', 700).cube('wood', 740).cube('wood', 780).cube('wood', 820)
        .cube('wood', 720).cube('wood', 760).cube('wood', 800).cube('wood', 740).cube('wood', 780)
        .pig(760).pig(640).pig(900);
    } },
    { name: 'The Little Fortress', birds: ['red', 'blue', 'yellow', 'black'], build: L => {
      L.post('stone', 650, 140).post('stone', 680, 140).post('wood', 720, 100).post('wood', 840, 100)
        .pig(780, true).beam('wood', 780, 160).pig(780);
    } },
    { name: 'Double Decker', birds: ['red', 'red', 'blue', 'yellow'], build: L => {
      L.post('wood', 660).post('wood', 780).pig(720).beam('wood', 720, 160)
        .post('wood', 680, 70).post('wood', 760, 70).pig(720).beam('wood', 720, 120);
    } },
    { name: 'Glass Cathedral', birds: ['yellow', 'blue', 'blue', 'black'], build: L => {
      L.post('glass', 640, 120).post('glass', 720, 120).post('glass', 800, 120).post('glass', 880, 120)
        .pig(680).pig(840).beam('glass', 680, 100).beam('glass', 840, 100).beam('glass', 760, 280).pig(760);
    } },
    { name: 'Stone Age', birds: ['black', 'yellow', 'red', 'red'], build: L => {
      L.post('stone', 700, 100).post('stone', 800, 100).pig(750).beam('stone', 750, 130).cube('wood', 750)
        .pig(750).pig(880);
    } },
    { name: 'Bunker Buster', birds: ['black', 'black', 'yellow', 'blue'], build: L => {
      L.cube('stone', 640, 60).cube('stone', 640, 60).post('stone', 820, 120).pig(730, true)
        .beam('stone', 730, 200).pig(730).cube('wood', 900).pig(900);
    } },
    { name: 'Pig Skyscraper', birds: ['red', 'yellow', 'yellow', 'black', 'blue'], build: L => {
      L.post('wood', 740, 100).post('wood', 820, 100).beam('wood', 780, 140)
        .post('wood', 740, 100).post('wood', 820, 100).pig(780).beam('wood', 780, 140)
        .pig(780, true).pig(640).pig(900);
    } },
    { name: 'Triple Trouble', birds: ['blue', 'blue', 'red', 'yellow', 'black'], build: L => {
      L.post('wood', 620, 90).post('wood', 700, 90).beam('wood', 660, 120).pig(660)
        .post('glass', 760, 90).post('glass', 840, 90).beam('glass', 800, 120).pig(800)
        .cube('stone', 900).pig(900);
    } },
    { name: 'Moat of Stone', birds: ['black', 'black', 'yellow', 'red', 'blue'], build: L => {
      L.post('stone', 640, 160).post('stone', 680, 160).pig(760).pig(840)
        .post('wood', 720, 70).post('wood', 880, 70).beam('wood', 800, 220).pig(800, true);
    } },
    { name: 'Wobbly Tower', birds: ['red', 'yellow', 'black', 'blue', 'red'], build: L => {
      L.cube('wood', 800).cube('glass', 800).cube('wood', 800).cube('glass', 800).cube('wood', 800)
        .pig(800).pig(700).post('stone', 740, 90).pig(900);
    } },
    { name: 'Hog Castle', birds: ['black', 'black', 'yellow', 'yellow', 'blue'], build: L => {
      L.post('stone', 660, 140).post('stone', 760, 140).post('stone', 860, 140)
        .pig(710).pig(810).beam('stone', 710, 100).beam('wood', 810, 100)
        .post('wood', 710, 80).post('wood', 810, 80).pig(760, true).beam('wood', 760, 220);
    } },
    { name: 'King Pig', birds: ['black', 'black', 'blue', 'yellow', 'red', 'red'], build: L => {
      L.post('stone', 640, 120).pig(700).post('stone', 760, 120)
        .post('stone', 820, 120).pig(880).post('stone', 940, 120)
        .beam('stone', 700, 160).beam('stone', 880, 140)
        .post('wood', 700, 80).post('wood', 880, 80).beam('wood', 790, 340).pig(740, true).pig(840, true);
    } },
  ];

  // ---------- levels 21-150 ----------
  // Each level combines several structures from a fixed seed, so its layout never changes between visits.
  const MORE_NAMES = [
    'Dandelion Gate', 'Buttercup Yard', 'Clover Corner', 'Millers Lane', 'Skylark Rise',
    'Chestnut Row', 'Rusty Rake', 'Mushroom Hollow', 'Harvest Crates', 'Bonfire Bench',
    'Amber Ridge', 'Haystack Hideout', 'Long Shadows', 'Copper Fence', 'Last Light',
    'Owl Hour', 'Firefly Porch', 'Lantern Steps', 'Quiet Moat', 'Silver Birches',
    'Daisy Terrace', 'Beehive Bluff', 'Puddle Jumpers', 'Windmill Watch', 'Picnic Panic',
    'Acorn Bank', 'Squirrel Stairs', 'Leaf Pile Lodge', 'Pumpkin Pantry', 'Crooked Orchard',
    'Balloon Dock', 'Rosy Rooftops', 'Warm Stones', 'Dusty Trail', 'Sundown Stilts',
    'Moonbeam Bridge', 'Bat Balcony', 'Frosty Panes', 'Sleepy Sentries', 'Starfall Keep',
    'Poppy Parade', 'Grasshopper Hall', 'Stork Nest', 'Meadow Market', 'Green Shutter Row',
    'Cider Cellar', 'Hedgehog House', 'Maple Maze', 'Windfall Works', 'Smoky Chimneys',
    'Peach Plateau', 'Canyon Crates', 'Glowing Glass', 'Hot Air Harbour', 'Dusk Patrol',
    'Midnight Snack', 'Comet Corner', 'Shadow Stables', 'Nightcap Tower', 'Twinkle Terrace',
    'Rainbow Barn', 'Tadpole Towers', 'Ladybird Lookout', 'Hayloft Heights', 'Sunny Side Up',
    'Bramble Bunker', 'Toadstool Town', 'Golden Gutter', 'Rustle and Tumble', 'October Outpost',
    'Crimson Crest', 'Lavender Ledge', 'Flamingo Fort', 'Ember Arches', 'Horizon House',
    'Moth Mansion', 'Blue Hour Bastion', 'Whispering Walls', 'Constellation Camp', 'Eclipse Alley',
    'Bison Paddock', 'Thunder Meadow', 'Boulder Garden', 'Wild Thyme Tower', 'Emerald Estate',
    'Old Oak Office', 'Antler Arcade', 'Stormy Granary', 'Fox and Boulder', 'Bronze Battlement',
    'Scarlet Citadel', 'Molten Mill', 'Vermilion Vault', 'Skyline Showdown', 'Sunset Stronghold',
    'Lynx Lair', 'Obsidian Porch', 'Meteor Manor', 'Boar Parliament', 'The Last Acorn',
    'Second Spring', 'Barley Barracks', 'Tulip Turrets', 'Cuckoo Castle', 'Honeycomb Hall',
    'Cobweb Cloisters', 'Walnut Works', 'Rowan Ramparts', 'Ginger Gatehouse', 'Copper Kettle',
    'Paprika Peak', 'Mango Manor', 'Coral Colonnade', 'Tangerine Towers', 'Afterglow Abbey',
    'Nightjar Nest', 'Pale Moon Pier', 'Velvet Vaults', 'Dreamers Den', 'Silver Spire',
    'Raven Ruins', 'Mossy Maze', 'Hollow Heart', 'Thornwood Throne', 'Badger Bastille',
    'Icicle Inn', 'Blizzard Barns', 'Snowdrift Citadel', 'Avalanche Alley', 'Crown of Tusks',
  ];

  // Seeds replaced after a layout proved unstable or too hard in simulated play.
  const RESEEDED = { 28: 1, 44: 1, 51: 1, 62: 1, 71: 1, 82: 2, 87: 1, 90: 1, 91: 1, 92: 1, 101: 1, 117: 1, 122: 1, 146: 1 };

  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Every structure is centred on x and stays inside its width.
  const STRUCTURES = {
    perch: { width: 64, pigs: 1, build: (L, x, kit) => {
      L.cube(kit.heavy(), x, 60);
      for (let i = kit.whole(1, 2); i > 0; i -= 1) L.cube(kit.material(), x);
      L.pig(x);
    } },
    shield: { width: 104, pigs: 1, build: (L, x, kit) => {
      const height = kit.whole(4, 6) * 20;
      L.post(kit.heavy(), x - 40, height).post(kit.material(), x + 40, height).pig(x).beam(kit.material(), x, 104).cube(kit.material(), x);
    } },
    table: { width: 122, pigs: 1, build: (L, x, kit) => {
      const legs = kit.material();
      for (let i = kit.whole(1, 2); i > 0; i -= 1) L.cube(legs, x - 36).cube(legs, x + 36);
      L.beam(kit.material(), x, 120).cube(kit.material(), x - 38).pig(x + 10);
    } },
    hut: { width: 142, pigs: 2, build: (L, x, kit) => {
      const walls = kit.material();
      const height = kit.whole(4, 6) * 20;
      L.post(walls, x - 54, height).post(walls, x + 54, height).pig(x, kit.big()).beam(kit.material(), x, 140)
        .cube(kit.material(), x - 48).cube(kit.material(), x + 48).pig(x);
    } },
    bunker: { width: 142, pigs: 2, build: (L, x, kit) => {
      L.post('stone', x - 56, 70).post('stone', x + 56, 70).pig(x).beam(kit.heavy(), x, 140)
        .post(kit.material(), x - 40, 60).post(kit.material(), x + 40, 60).pig(x).beam(kit.material(), x, 110);
    } },
    tower: { width: 122, pigs: 2, build: (L, x, kit) => {
      const storeys = kit.whole(2, 3);
      for (let i = 0; i < storeys; i += 1) {
        const walls = kit.material();
        const reach = 46 - i * 4;
        L.post(walls, x - reach, 60).post(walls, x + reach, 60);
        if (i < 2) L.pig(x);
        L.beam(kit.material(), x, 120 - i * 8);
      }
    } },
    pyramid: { width: 162, pigs: 1, build: (L, x, kit) => {
      for (let row = 4; row > 1; row -= 1) {
        const material = kit.material();
        for (let i = 0; i < row; i += 1) L.cube(material, x + (i - (row - 1) / 2) * 40);
      }
      L.pig(x);
    } },
    bridge: { width: 202, pigs: 3, build: (L, x, kit) => {
      const pillars = kit.material();
      for (let i = kit.whole(2, 3); i > 0; i -= 1) L.cube(pillars, x - 76).cube(pillars, x + 76);
      L.pig(x, kit.big()).beam(kit.material(), x, 200).post(kit.material(), x - 86, 60).post(kit.material(), x + 86, 60).post(kit.material(), x, 60)
        .pig(x - 44).pig(x + 44).beam(kit.material(), x, 200);
    } },
    castle: { width: 182, pigs: 2, build: (L, x, kit) => {
      const walls = kit.heavy();
      for (let i = 0; i < 3; i += 1) L.cube(walls, x - 68).cube(walls, x + 68);
      L.pig(x).beam(kit.material(), x, 180).cube(kit.material(), x - 60).cube(kit.material(), x + 60).pig(x);
    } },
  };

  // Side buildings that make the hand-written levels 6-20 bigger: [structure, material, extra bird].
  const ANNEXES = [
    ['table', 'wood', 'black'], ['shield', 'wood', 'black'], ['perch', 'wood', 'yellow'], ['table', 'wood', 'black'], ['perch', 'stone', 'black'],
    ['pyramid', 'wood', 'black'], ['hut', 'glass', 'black'], ['tower', 'wood', 'black'], ['perch', 'wood', 'black'], ['shield', 'stone', 'black'],
    ['hut', 'wood', 'black'], ['table', 'wood', 'yellow'], ['tower', 'glass', 'black'], ['pyramid', 'wood', 'black'], ['shield', 'wood', 'black'],
  ];
  const FIRST_ANNEX = 5;
  const ANNEX_X = 512;

  function addAnnex(level, builder, birds) {
    const annex = ANNEXES[level - FIRST_ANNEX];
    if (!annex) return;
    const [name, material, bird] = annex;
    STRUCTURES[name].build(builder, ANNEX_X, { material: () => material, heavy: () => material, big: () => false, whole: low => low });
    birds.push(bird);
  }

  // ---------- boss levels: 50, 100 and 150 ----------
  const BOSS_LEVELS = {
    49: { name: 'Boss: Iron Boar', birds: ['red', 'yellow', 'black', 'blue', 'yellow', 'black'], build: L => {
      L.cube('wood', 700).cube('wood', 740).cube('wood', 780).cube('wood', 820).boss('iron', 760)
        .post('wood', 690, 100).post('wood', 830, 100).beam('wood', 760, 180).cube('wood', 730).cube('wood', 790)
        .post('wood', 880, 80).post('wood', 946, 80).pig(913).beam('wood', 913, 86)
        .cube('wood', 560, 60).cube('wood', 560).pig(560);
    } },
    99: { name: 'Boss: Crystal Boar', birds: ['yellow', 'black', 'red', 'yellow', 'black', 'blue', 'black'], build: L => {
      L.cube('stone', 690).cube('wood', 730).cube('wood', 770).cube('stone', 810).boss('crystal', 750)
        .post('glass', 680, 110).post('glass', 820, 110).beam('wood', 750, 180)
        .post('wood', 710, 60).post('wood', 790, 60).pig(750).beam('wood', 750, 120)
        .post('stone', 876, 90).post('wood', 942, 90).pig(909).beam('wood', 909, 86)
        .post('wood', 530, 80).post('wood', 610, 80).pig(570).beam('wood', 570, 120);
    } },
    149: { name: 'Boss: Boar King', birds: ['black', 'yellow', 'black', 'red', 'black', 'yellow', 'black'], build: L => {
      L.cube('stone', 680).cube('stone', 720).cube('stone', 760).cube('stone', 800).cube('stone', 840).boss('king', 760)
        .post('wood', 680, 120).post('wood', 840, 120).beam('wood', 760, 200).cube('wood', 690).cube('wood', 830)
        .post('stone', 880, 100).post('stone', 946, 100).pig(913).beam('wood', 913, 86)
        .post('wood', 500, 80).post('wood', 600, 80).pig(550).beam('wood', 550, 140).cube('glass', 520).cube('glass', 580);
    } },
  };

  function composeLevel(order) {
    const progress = order / (MORE_NAMES.length - 1);
    const random = seededRandom(7000 + order * 97 + (RESEEDED[order + 21] || 0));
    const pick = list => list[Math.floor(random() * list.length)];
    const kit = {
      whole: (low, high) => low + Math.floor(random() * (high - low + 1)),
      material: () => (random() < 0.22 ? 'glass' : random() < 0.1 + progress * 0.2 ? 'stone' : 'wood'),
      heavy: () => (random() < 0.35 + progress * 0.3 ? 'stone' : 'wood'),
      big: () => random() < 0.1 + progress * 0.15,
    };
    const wanted = 3 + (random() < 0.2 + progress * 0.5 ? 1 : 0);
    const maxPigs = progress < 0.3 ? 4 : 5;
    const chosen = [];
    let width = 0;
    let pigs = 0;
    for (let attempt = 0; attempt < 40 && chosen.length < wanted; attempt += 1) {
      const name = pick(Object.keys(STRUCTURES));
      const structure = STRUCTURES[name];
      if (chosen.includes(name) || width + structure.width + 14 > 530 || pigs + structure.pigs > maxPigs) continue;
      chosen.push(name);
      width += structure.width + 14;
      pigs += structure.pigs;
    }
    const gap = 14 + Math.floor((random() * (530 - width)) / chosen.length);
    const builder = new Builder();
    let edge = 955;
    chosen.forEach(name => {
      const { width: size, build } = STRUCTURES[name];
      build(builder, Math.round(edge - size / 2), kit);
      edge -= size + gap;
    });
    const count = Math.max(5, Math.min(7, 2 + builder.pigs.length));
    const birds = Array.from({ length: count }, () => pick(['red', 'blue', 'yellow', 'black']));
    // Two eagle-owls at least, so sheltered boars can always be reached.
    birds[1] = 'black';
    birds[count - 1] = 'black';
    return { name: MORE_NAMES[order], birds, blocks: builder.blocks, pigs: builder.pigs };
  }

  const LEVEL_COUNT = LEVELS.length + MORE_NAMES.length;

  function buildLevel(index) {
    if (index >= LEVELS.length && index < LEVEL_COUNT && !BOSS_LEVELS[index]) return { index, ...composeLevel(index - LEVELS.length) };
    const level = LEVELS[index] || BOSS_LEVELS[index];
    if (!level) throw new RangeError(`No level ${index}`);
    const builder = new Builder();
    level.build(builder);
    const birds = level.birds.slice();
    addAnnex(index, builder, birds);
    return { index, name: level.name, birds, blocks: builder.blocks, pigs: builder.pigs };
  }

  function starsFor(birdsLeft, birdsTotal) {
    if (birdsLeft * 2 >= birdsTotal) return 3;
    return birdsLeft >= 1 ? 2 : 1;
  }

  const api = { WORLD, SLING, MATERIALS, BIRDS, PIG, BOSSES, LEVEL_COUNT, buildLevel, starsFor };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AngryLevels = api;
}(typeof globalThis === 'object' ? globalThis : this));
