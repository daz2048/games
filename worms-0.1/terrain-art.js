(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WormsTerrainArt = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function paint(mask, width, height, waterline, pixels) {
    const exposure = new Uint16Array(width);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const pixel = index * 4;
        if (y >= waterline || !mask[index]) {
          exposure[x] = 0;
          pixels[pixel + 3] = 0;
          continue;
        }
        const depth = exposure[x]++;
        const row = Math.floor(y / 26);
        const shift = row % 2 * 19;
        const column = Math.floor((x + shift) / 38);
        const hash = (Math.imul(column + 107, 374761393) ^ Math.imul(row + 59, 668265263)) >>> 0;
        const dx = ((x + shift) % 38 - 19 + (hash % 9) - 4) / (14 + (hash >>> 8) % 5);
        const dy = (y % 26 - 13 + ((hash >>> 4) % 7) - 3) / (8 + (hash >>> 12) % 4);
        const stone = dx * dx + dy * dy < 0.9 + 0.13 * Math.sin(x * 0.23 + y * 0.17);
        const glint = stone && dy < -0.35 ? 9 : 0;
        const grain = ((Math.imul(x + 23, 374761393) ^ Math.imul(y + 19, 668265263)) >>> 29) - 4;
        const shade = (stone ? 13 + (hash >>> 16) % 10 : -10) + glint + grain;
        const rim = depth < 4;
        pixels[pixel] = rim ? 189 + grain : 83 + shade;
        pixels[pixel + 1] = rim ? 178 + grain : 83 + shade;
        pixels[pixel + 2] = rim ? 146 + grain : 97 + shade;
        pixels[pixel + 3] = 255;
      }
    }
  }

  return { paint };
});
