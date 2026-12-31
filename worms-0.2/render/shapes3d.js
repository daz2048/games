import * as THREE from '#render/three';

export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bakes coloured parts into one geometry so a prop costs a single draw call.
export function merge(parts) {
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const color = new THREE.Color();
  const pieces = parts.map(({ geo, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], color: hex = 0xffffff }) => {
    const piece = geo.index ? geo.toNonIndexed() : geo.clone();
    quaternion.setFromEuler(new THREE.Euler(...rot));
    matrix.compose(new THREE.Vector3(...at), quaternion, new THREE.Vector3(...scale));
    piece.applyMatrix4(matrix);
    return { piece, hex };
  });
  const total = pieces.reduce((sum, { piece }) => sum + piece.attributes.position.count, 0);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let offset = 0;
  for (const { piece, hex } of pieces) {
    position.set(piece.attributes.position.array, offset);
    normal.set(piece.attributes.normal.array, offset);
    color.set(hex);
    for (let i = 0; i < piece.attributes.position.array.length; i += 3) color.toArray(colors, offset + i);
    offset += piece.attributes.position.array.length;
    piece.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

export function canvasTexture(width, height, draw, { srgb = true, repeat = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

function lattice(size, cells, rand) {
  const points = new Float32Array(cells * cells);
  for (let i = 0; i < points.length; i++) points[i] = rand();
  const out = new Float32Array(size * size);
  const scale = cells / size;
  for (let y = 0; y < size; y++) {
    const fy = y * scale;
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    const sy = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < size; x++) {
      const fx = x * scale;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const sx = tx * tx * (3 - 2 * tx);
      const a = points[(y0 % cells) * cells + (x0 % cells)];
      const b = points[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = points[((y0 + 1) % cells) * cells + (x0 % cells)];
      const d = points[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}

function cellular(size, cells, rand) {
  const jitter = new Float32Array(cells * cells * 2);
  for (let i = 0; i < jitter.length; i++) jitter[i] = rand();
  const out = new Float32Array(size * size);
  const scale = cells / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = x * scale;
      const fy = y * scale;
      const cx = Math.floor(fx);
      const cy = Math.floor(fy);
      let nearest = 9;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const gx = (cx + dx + cells * 4) % cells;
          const gy = (cy + dy + cells * 4) % cells;
          const px = cx + dx + jitter[(gy * cells + gx) * 2];
          const py = cy + dy + jitter[(gy * cells + gx) * 2 + 1];
          nearest = Math.min(nearest, Math.hypot(fx - px, fy - py));
        }
      }
      out[y * size + x] = Math.min(1, nearest);
    }
  }
  return out;
}

// Tileable detail noise in four channels: soft blotches, mid grain, cellular stones and fine speckle.
export function detailNoise(size = 256, seed = 7) {
  const rand = random(seed);
  const soft = [lattice(size, 4, rand), lattice(size, 8, rand), lattice(size, 16, rand)];
  const mid = [lattice(size, 16, rand), lattice(size, 32, rand)];
  const stones = cellular(size, 10, rand);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = (soft[0][i] * 0.55 + soft[1][i] * 0.3 + soft[2][i] * 0.15);
    const g = (mid[0][i] * 0.6 + mid[1][i] * 0.4);
    const b = 1 - stones[i];
    data[i * 4] = Math.max(0, Math.min(255, r * 255));
    data[i * 4 + 1] = Math.max(0, Math.min(255, g * 255));
    data[i * 4 + 2] = Math.max(0, Math.min(255, b * 255));
    data[i * 4 + 3] = rand() * 255;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export const toWorld = (x, y) => ({ x, y: -y });
