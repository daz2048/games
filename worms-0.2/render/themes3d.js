// Per-world look: sky, light, fog, terrain palette, sea. A theme is plain data so the campaign can pick one by id.
export const THEMES = {
  meadow: {
    id: 'meadow', name: 'Podlasie Meadows',
    sky: { top: 0x2f86e6, mid: 0x86c9f5, bottom: 0xeaf7ff },
    fog: { color: 0xcfe9f8, near: 2200, far: 9000 },
    exposure: 1.0,
    sun: { color: 0xfff0d2, power: 3.1, position: [-420, 620, 560], disc: 0xfff4c8 },
    rim: { color: 0xbfe4ff, power: 0.9 },
    hemi: { sky: 0xd2ecff, ground: 0x6a8f45, power: 1.15 },
    terrain: {
      grass: 0x5fb237, grassLight: 0xa8e05a, grassDark: 0x3c8a29, dirt: 0x96613a, dirtDeep: 0x573520,
      stone: 0xd2c3a8, under: 0x4a4a56, scorch: 0x231e1c, rock: 0x7d8493, plank: 0xb98245,
    },
    water: { shallow: 0x3cc0dc, deep: 0x0b4a7e, foam: 0xeaffff, sky: 0xa8d8f2 },
    mountains: [0x86abc0, 0x6f98b0, 0x5a86a4],
    clouds: 0xffffff,
  },
};

export const DEFAULT_THEME = 'meadow';
