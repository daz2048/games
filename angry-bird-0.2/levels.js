(function (root) {
  'use strict';

  const inNode = typeof module === 'object' && module.exports;
  const { LATER_BOSSES } = inNode ? require('./bosses.js') : root.AngryBosses;
  const { BOAR_TYPES, MID_BOSSES } = inNode ? require('./boars.js') : root.AngryBoars;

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
    treasure: { name: 'Treasure', radius: 17, density: 0.005, color: 0xffc933, ability: 'Every power at once, then Judgement Day and the Big Bang' },
  };

  const PIG = { hp: 25, bigHp: 100, density: 0.0012, radius: 22, bigRadius: 32 };
  const BOSSES = {
    iron: { name: 'Iron Boar', radius: 40, hp: 200 },
    crystal: { name: 'Crystal Boar', radius: 44, hp: 240 },
    king: { name: 'Boar King', radius: 48, hp: 250 },
    ...MID_BOSSES,
    ...LATER_BOSSES,
    // Not in any level: drops in to fight the treasure bird.
    mega: { name: 'Mega Boar', radius: 105, hp: 4000, finish: 'gold', coat: [0x8a2440, 0xe89aa8], parts: [
      ['tube', [0, 0.88, 0], [0.82, 0.3, 0.82], 0xffc42e], ['ring', [0, 0.74, 0], [0.84, 1.4, 0.84], 0xffe48a], ['ball', [0, 1.16, 0], [0.54, 0.34, 0.54], 0x3a0c50],
      ...Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2).flatMap((a, i) => [
        ['cone', [Math.cos(a) * 0.74, 1.26, Math.sin(a) * 0.74], [0.2, i % 2 ? 0.5 : 0.74, 0.14], 0xffc42e], ['gem', [Math.cos(a) * 0.85, 0.9, Math.sin(a) * 0.85], [0.1, 0.13, 0.1], i % 2 ? 0xff2f55 : 0x7ff0ff],
      ]),
      ...[1, -1].flatMap(side => [
        ['cone', [side * 1.16, 0.72, 0], [0.24, 1.1, 0.24], 0x1c1018, [0, 0, side * -0.75]], ['box', [side * 0.42, 0.6, 0.88], [0.56, 0.14, 0.14], 0x1c1018, [0, 0, side * 0.42]],
        ['cone', [side * 1.12, 0.05, 0.05], [0.18, 0.5, 0.18], 0xffc42e, [0, 0, side * -1.55]], ['cone', [side * 1.02, -0.4, 0.2], [0.15, 0.44, 0.15], 0xffc42e, [0, 0, side * -1.9]],
      ]),
      ['ring', [0, -0.46, 1.34], [0.18, 0.8, 0.18], 0xffd34d, [1.57, 0, 0]],
    ] },
    // The treasure bird's rival, only in the last level.
    mpig: { name: 'M Pig', radius: 46, hp: 3000, finish: 'gold', solid: 'gold', keeps: true, coat: [0xffb822, 0x5a1f86], parts: [
      ...[1, -1].flatMap(side => Array.from({ length: 8 }, (_, i) => {
        const lean = 0.35 + i * 0.2;
        const length = 1.7 - Math.abs(i - 2) * 0.12;
        const reach = length / 2 + 0.62;
        return ['ball', [side * Math.sin(lean) * reach, Math.cos(lean) * reach, -0.4], [0.13, length / 2, 0.06], [0x9a2fe0, 0xff2f6a, 0x3a1060][i % 3], [0, 0, -side * lean]];
      })),
      ['tube', [0, 0.92, 0], [0.62, 0.26, 0.62], 0xffd34d], ['ball', [0, 1.1, 0], [0.42, 0.26, 0.42], 0x3a1060], ['ring', [0, 1.92, 0], [0.62, 1.2, 0.62], 0xff2f6a],
      ...Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2).flatMap((a, i) => [
        ['cone', [Math.cos(a) * 0.57, 1.24, Math.sin(a) * 0.57], [0.15, i % 2 ? 0.4 : 0.6, 0.1], 0xffd34d], ['gem', [Math.cos(a) * 0.65, 0.93, Math.sin(a) * 0.65], [0.08, 0.1, 0.08], i % 2 ? 0xff2f55 : 0xc86aff],
      ]),
      ...[1, -1].flatMap(side => [['box', [side * 0.38, 0.3, 0.98], [0.56, 0.4, 0.14], 0x0c0814], ['box', [side * 0.36, 0.36, 1.06], [0.24, 0.06, 0.03], 0xff2f55, [0, 0, 0.4]]]), ['box', [0, 0.36, 1.02], [0.3, 0.08, 0.1], 0xffe08a],
      ['ring', [0, -0.46, 0], [0.97, 1, 0.97], 0xffe08a], ['tube', [0, -0.72, 0.88], [0.34, 0.08, 0.34], 0xffe08a, [1.1, 0, 0]],
      ...[1, -1].flatMap(side => [['box', [side * 0.17, -0.68, 0.97], [0.07, 0.32, 0.06], 0x3a1060, [0.45, 0, 0]], ['box', [side * 0.075, -0.65, 0.98], [0.06, 0.25, 0.06], 0x3a1060, [0.45, 0, side * -0.55]]]),
    ] },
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
    { name: 'Glass Cathedral', birds: ['yellow', 'black', 'blue', 'blue', 'black'], build: L => {
      L.post('glass', 640, 120).post('glass', 720, 120).post('glass', 800, 120).post('glass', 880, 120)
        .pig(680).pig(840).beam('glass', 680, 100).beam('glass', 840, 100).beam('glass', 760, 280).pig(760);
    } },
    { name: 'Stone Age', birds: ['black', 'yellow', 'red', 'red'], build: L => {
      L.post('stone', 700, 100).post('stone', 800, 100).pig(750).beam('stone', 750, 130).cube('wood', 750)
        .pig(750).pig(880);
    } },
    { name: 'Bunker Buster', birds: ['black', 'black', 'yellow', 'blue', 'black'], build: L => {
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
  const RESEEDED = { 25: 2, 28: 1, 44: 1, 51: 1, 62: 1, 71: 1, 82: 2, 87: 1, 90: 1, 91: 1, 92: 1, 101: 1, 117: 1, 122: 1, 125: 5, 146: 1, 169: 1, 173: 1, 175: 4, 187: 2, 189: 1, 196: 1, 199: 1, 200: 2, 221: 2, 222: 1, 225: 4, 238: 1, 244: 2, 250: 2, 264: 1, 267: 1, 275: 1, 278: 1, 281: 1, 285: 2, 286: 1, 292: 1, 300: 1, 304: 1, 317: 1, 332: 2, 337: 1, 340: 1, 346: 1, 347: 1, 375: 1, 383: 1, 385: 2, 388: 1, 398: 1, 421: 1, 427: 2, 431: 1, 434: 2, 472: 1, 474: 2, 475: 3, 478: 1, 479: 1, 488: 1, 489: 2, 493: 1, 498: 3, 500: 2, 502: 1, 521: 1, 523: 1, 525: 2, 528: 1, 531: 1, 535: 2, 546: 1, 547: 1, 550: 9, 571: 1, 581: 1, 587: 2, 588: 1, 592: 1, 594: 1, 596: 1, 600: 2, 606: 1, 612: 1, 628: 1, 643: 1, 647: 2, 648: 1, 650: 1, 675: 2, 682: 1, 688: 1, 692: 2, 696: 1, 700: 5, 706: 1, 722: 1, 725: 2, 726: 1, 744: 1, 748: 1, 750: 1, 757: 1, 771: 1, 777: 1, 788: 1, 799: 1, 800: 2, 823: 1, 825: 2, 827: 1, 835: 1, 840: 2, 844: 1, 850: 3, 859: 1, 884: 1, 887: 1, 888: 1, 900: 2, 913: 1, 923: 1, 925: 4, 928: 1, 936: 1, 940: 1, 942: 1, 944: 1, 947: 1, 948: 1, 950: 3, 970: 1, 975: 2, 984: 2, 993: 1, 995: 1, 997: 1 };

  // The same for which boars are special, used where the buildings must stay as they are.
  const BOAR_SEEDS = { 13: 2, 50: 1, 114: 7, 117: 4 };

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

  // ---------- levels 151-1000 ----------
  // Kept apart from the structures above: adding to that list would change levels 21-150.
  const LATER_STRUCTURES = {
    ...STRUCTURES,
    stilts: { width: 90, pigs: 1, build: (L, x, kit) => {
      const legs = kit.material();
      L.post(legs, x - 30, 120).post(legs, x + 30, 120).beam(kit.material(), x, 90).pig(x);
    } },
    steps: { width: 134, pigs: 2, build: (L, x, kit) => {
      [1, 2, 3].forEach((height, column) => {
        const material = kit.material();
        for (let i = 0; i < height; i += 1) L.cube(material, x + 2 + (column - 1) * 40);
      });
      L.pig(x - 43).pig(x + 42);
    } },
    vault: { width: 122, pigs: 2, build: (L, x, kit) => {
      L.post('glass', x - 46, 60).post('glass', x + 46, 60).pig(x).beam(kit.heavy(), x, 120)
        .cube(kit.material(), x - 36).cube(kit.material(), x + 36).beam(kit.material(), x, 120).pig(x);
    } },
    tray: { width: 106, pigs: 1, build: (L, x, kit) => {
      const pillar = kit.material();
      for (let i = kit.whole(2, 3); i > 0; i -= 1) L.cube(pillar, x);
      L.beam(kit.material(), x, 104).cube(kit.material(), x - 41, 20).cube(kit.material(), x + 41, 20).pig(x);
    } },
    silo: { width: 90, pigs: 2, build: (L, x, kit) => {
      for (let i = 0; i < 2; i += 1) {
        const walls = kit.material();
        L.post(walls, x - 34, 60).post(walls, x + 34, 60).pig(x).beam(kit.material(), x, 90);
      }
      L.cube(kit.material(), x);
    } },
    gate: { width: 184, pigs: 2, build: (L, x, kit) => {
      const walls = kit.heavy();
      const height = kit.whole(4, 6) * 20;
      [-80, -48, 48, 80].forEach(offset => L.post(walls, x + offset, height));
      L.pig(x, kit.big()).beam(kit.material(), x, 182).cube(kit.material(), x - 64).cube(kit.material(), x + 64).pig(x);
    } },
    dominoes: { width: 164, pigs: 2, build: (L, x, kit) => {
      L.post(kit.material(), x - 72, kit.whole(4, 6) * 20).pig(x - 36).post(kit.heavy(), x, kit.whole(3, 5) * 20).pig(x + 36).post(kit.material(), x + 72, kit.whole(3, 5) * 20);
    } },
    loft: { width: 144, pigs: 2, build: (L, x, kit) => {
      const walls = kit.material();
      L.cube(walls, x - 50).cube(walls, x + 50).cube(walls, x - 50).cube(walls, x + 50).pig(x).beam(kit.material(), x, 142)
        .post(kit.material(), x - 40, 60).post(kit.material(), x + 40, 60).pig(x).beam(kit.material(), x, 120).cube(kit.material(), x);
    } },
  };

  const LATER_BOSS_ORDER = Object.keys(LATER_BOSSES);
  const MID_BOSS_ORDER = Object.keys(MID_BOSSES);
  const ARENAS = {
    hall: { width: 206, build: (L, x, kit, boss) => {
      const floor = kit.heavy();
      [-80, -40, 0, 40, 80].forEach(offset => L.cube(floor, x + offset));
      const walls = kit.material();
      L.boss(boss, x).post(walls, x - 80, 140).post(walls, x + 80, 140).beam('wood', x, 200).cube(kit.material(), x - 60).cube(kit.material(), x + 60);
    } },
    throne: { width: 246, build: (L, x, kit, boss) => {
      const base = kit.heavy();
      [-80, -40, 0, 40, 80].forEach(offset => L.cube(base, x + offset));
      const seat = kit.material();
      [-40, 0, 40].forEach(offset => L.cube(seat, x + offset));
      L.boss(boss, x).post(kit.material(), x - 112, 140).post(kit.material(), x + 112, 120);
    } },
    fort: { width: 206, build: (L, x, kit, boss) => {
      const walls = kit.material();
      for (let i = 0; i < 4; i += 1) L.cube(walls, x - 80).cube(walls, x + 80);
      L.boss(boss, x).beam('wood', x, 204).cube(kit.material(), x - 40).cube(kit.material(), x + 40);
    } },
  };

  const FIRST_WORDS = [
    'Sleepy', 'Golden', 'Wonky', 'Hidden', 'Frosty', 'Mighty', 'Rusty', 'Secret', 'Windy', 'Crooked', 'Ancient', 'Bouncy', 'Silver', 'Grumpy', 'Lucky', 'Stormy',
    'Tiny', 'Giant', 'Velvet', 'Wild', 'Twisted', 'Shiny', 'Foggy', 'Brave', 'Lonely', 'Noisy', 'Royal', 'Dizzy', 'Muddy', 'Magic', 'Thorny', 'Sunken',
  ];
  const LAST_WORDS = [
    'Castle', 'Bakery', 'Tower', 'Harbour', 'Garden', 'Market', 'Fortress', 'Lighthouse', 'Barn', 'Library', 'Palace', 'Bridge', 'Cottage', 'Mill', 'Quarry', 'Temple',
    'Station', 'Workshop', 'Orchard', 'Den', 'Museum', 'Stable', 'Pantry', 'Theatre', 'Gate', 'Cellar', 'Attic', 'Canyon', 'Chapel', 'Circus', 'Nest', 'Hideout',
  ];

  // An odd step walks through all 1024 word pairs without repeating one.
  function laterName(index) {
    const pairNumber = ((index - LATER_START) * 397 + 11) % (FIRST_WORDS.length * LAST_WORDS.length);
    return `${FIRST_WORDS[Math.floor(pairNumber / LAST_WORDS.length)]} ${LAST_WORDS[pairNumber % LAST_WORDS.length]}`;
  }

  const LEVEL_COUNT = 1000;

  // Level 1000: every kind of boar, Titan, the Boar King, the Mega Boar and the hovering M Pig, among golden blocks.
  // `health` is what every boar there has, `army` is how many more the M Pig can call.
  function goldWasteland() {
    const builder = new Builder();
    const kinds = Object.keys(BOAR_TYPES);
    [0, 1].forEach(storey => {
      [412, 492, 572, 652, 725].forEach((x, i) => builder.post(i % 2 ? 'stone' : 'wood', x, 60));
      [452, 532, 612, 688].forEach((x, i) => {
        builder.pig(x);
        builder.pigs[builder.pigs.length - 1].type = kinds[storey * 4 + i];
      });
      builder.beam('stone', 484, 168).beam('stone', 652, 166);
    });
    builder.cube('stone', 424).cube('stone', 568).cube('stone', 712).pig(424).pig(568).pig(712)
      .boss('titan', 496).boss('king', 642).boss('mega', 850).boss('mpig', 600);
    builder.pigs.filter(pig => ['mega', 'mpig'].includes(pig.boss)).forEach(pig => { pig.divine = true; });
    Object.assign(builder.pigs[builder.pigs.length - 1], { y: 138, hover: true });
    return {
      index: LEVEL_COUNT - 1, name: 'Golden Wasteland', golden: true, health: 99999999, army: 100, blocks: builder.blocks, pigs: builder.pigs,
      hint: 'GOLDEN WASTELAND: every boar has 99,999,999 HP and 100 more are coming. Press M, you will need him!',
      birds: ['black', 'black', 'yellow', 'black', 'blue', 'black', 'red', 'black', 'yellow', 'black'],
    };
  }
  const BOSS_EVERY = 50;
  const isMidBoss = index => (index + 1) % BOSS_EVERY === BOSS_EVERY / 2;
  const LATER_START = LEVELS.length + MORE_NAMES.length;

  function composeLater(index) {
    const number = index + 1;
    const random = seededRandom(90000 + index * 131 + (RESEEDED[number] || 0) * 7919);
    const pick = list => list[Math.floor(random() * list.length)];
    // Each setting of five levels has its own mix of materials, and difficulty climbs towards each boss.
    const flavour = seededRandom(500 + Math.floor(index / 5) * 17);
    const glass = 0.1 + flavour() * 0.3;
    const stone = 0.08 + flavour() * 0.24;
    const climb = (index % BOSS_EVERY) / (BOSS_EVERY - 1);
    const kit = {
      whole: (low, high) => low + Math.floor(random() * (high - low + 1)),
      material: () => (random() < glass ? 'glass' : random() < stone * (0.6 + climb * 0.6) ? 'stone' : 'wood'),
      heavy: () => (random() < 0.3 + climb * 0.3 ? 'stone' : 'wood'),
      big: () => random() < 0.08 + climb * 0.16,
    };
    const round = Math.floor(number / BOSS_EVERY);
    const boss = isMidBoss(index) ? MID_BOSS_ORDER[round] : number % BOSS_EVERY === 0 ? LATER_BOSS_ORDER[round - 4] : null;
    const chosen = [];
    let room = 530;
    if (boss) {
      const arena = pick(Object.values(ARENAS));
      chosen.push({ width: arena.width, pigs: 0, build: (L, x) => arena.build(L, x, kit, boss) });
      room -= arena.width + 14;
    }
    const wanted = boss ? 3 : 3 + (random() < 0.3 + climb * 0.4 ? 1 : 0);
    let boars = boss ? 3 : climb < 0.4 ? 4 : 5;
    for (let attempt = 0; attempt < 40 && chosen.length < wanted; attempt += 1) {
      const structure = pick(Object.values(LATER_STRUCTURES));
      if (chosen.includes(structure) || structure.width + 14 > room || structure.pigs > boars) continue;
      chosen.push(structure);
      room -= structure.width + 14;
      boars -= structure.pigs;
    }
    if (random() < 0.5) chosen.reverse();
    const gap = 14 + Math.floor((random() * room) / chosen.length);
    const builder = new Builder();
    let edge = 955;
    chosen.forEach(({ width, build }) => {
      build(builder, Math.round(edge - width / 2), kit);
      edge -= width + gap;
    });
    const count = boss ? 7 : Math.max(5, Math.min(7, 2 + builder.pigs.length));
    const birds = Array.from({ length: count }, () => pick(['red', 'blue', 'yellow', 'black']));
    birds[1] = 'black';
    birds[count - 1] = 'black';
    if (boss) birds[3] = 'black';
    return { name: boss ? `Boss: ${BOSSES[boss].name}` : laterName(index), birds, blocks: builder.blocks, pigs: builder.pigs };
  }

  // Turns some ordinary boars into special ones. Each kind is certain to appear in its first level.
  function addBoarTypes(level) {
    const number = level.index + 1;
    const known = Object.keys(BOAR_TYPES).filter(id => BOAR_TYPES[id].from <= number);
    if (!known.length) return level;
    const random = seededRandom(31337 + level.index * 53 + (BOAR_SEEDS[number] || 0) * 101);
    let debut = known.find(id => BOAR_TYPES[id].from === number);
    level.pigs.filter(pig => !pig.big && !pig.boss && !pig.type).forEach(pig => {
      const type = debut || (random() < 0.32 ? known[Math.floor(random() * known.length)] : null);
      debut = null;
      if (type && !(type === 'doctor' && level.pigs.some(other => other.type === type))) pig.type = type;
    });
    return level;
  }

  function buildLevel(index) {
    return addBoarTypes(layoutLevel(index));
  }

  function layoutLevel(index) {
    if (index === LEVEL_COUNT - 1) return goldWasteland();
    if (Number.isInteger(index) && index < LEVEL_COUNT && (index >= LATER_START || (index > 0 && isMidBoss(index)))) return { index, ...composeLater(index) };
    if (index >= LEVELS.length && index < LATER_START && !BOSS_LEVELS[index]) return { index, ...composeLevel(index - LEVELS.length) };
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

  const api = { WORLD, SLING, MATERIALS, BIRDS, PIG, BOSSES, BOAR_TYPES, LEVEL_COUNT, buildLevel, starsFor };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AngryLevels = api;
}(typeof globalThis === 'object' ? globalThis : this));
