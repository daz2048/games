export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bakes coloured parts into one geometry, so a whole character costs a single draw call.
export function merge(THREE, parts) {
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
  pieces.forEach(({ piece, hex }) => {
    position.set(piece.attributes.position.array, offset);
    normal.set(piece.attributes.normal.array, offset);
    color.set(hex);
    for (let i = 0; i < piece.attributes.position.array.length; i += 3) color.toArray(colors, offset + i);
    offset += piece.attributes.position.array.length;
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

export function roundedBox(THREE, width, height, depth, bevel) {
  const x = width / 2 - bevel;
  const y = height / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1,
  });
  geometry.translate(0, 0, bevel - depth / 2);
  return geometry;
}

export function canvasTexture(THREE, width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
