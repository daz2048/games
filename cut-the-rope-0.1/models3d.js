/* Three.js models for everything that takes part in a level. */

export const WIDTH = 960;
export const HEIGHT = 540;
export const toX = x => x - WIDTH / 2;
export const toY = y => HEIGHT / 2 - y;
export const GROUND_Y = toY(522);

export function createKit(THREE) {
  const geometries = new Map();
  const materials = new Map();
  const textures = [];
  const geometry = (key, make) => {
    if (!geometries.has(key)) geometries.set(key, make());
    return geometries.get(key);
  };
  const material = (color, options = {}) => {
    const key = `${color}:${JSON.stringify(options)}`;
    if (!materials.has(key)) {
      const { basic, ...rest } = options;
      materials.set(key, basic
        ? new THREE.MeshBasicMaterial({ color, ...rest })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...rest }));
    }
    return materials.get(key);
  };
  const mesh = (geo, color, options, shadow = true) => {
    const object = new THREE.Mesh(geo, material(color, options));
    object.castShadow = shadow;
    object.receiveShadow = shadow;
    return object;
  };
  const sphere = () => geometry('sphere', () => new THREE.SphereGeometry(1, 28, 20));
  const ball = (color, rx, ry = rx, rz = rx, options) => {
    const object = mesh(sphere(), color, options);
    object.scale.set(rx, ry, rz);
    return object;
  };
  const box = (color, w, h, d, options) => {
    const object = mesh(geometry('box', () => new THREE.BoxGeometry(1, 1, 1)), color, options);
    object.scale.set(w, h, d);
    return object;
  };
  const rod = (color, r, h, options, top = 1) => {
    const object = mesh(geometry(`rod${top}`, () => new THREE.CylinderGeometry(top, 1, 1, 20)), color, options);
    object.scale.set(r, h, r);
    return object;
  };
  const cone = (color, r, h, options) => {
    const object = mesh(geometry('cone', () => new THREE.ConeGeometry(1, 1, 20)), color, options);
    object.scale.set(r, h, r);
    return object;
  };
  const ring = (color, r, tube, options, arc = Math.PI * 2) => mesh(geometry(`ring${r}:${tube}:${arc}`, () => new THREE.TorusGeometry(r, tube, 10, 48, arc)), color, options);
  const texture = (size, paint) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    paint(canvas.getContext('2d'), size);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    textures.push(result);
    return result;
  };
  const at = (object, x, y, z = 0) => {
    object.position.set(x, y, z);
    return object;
  };
  const group = (...children) => {
    const result = new THREE.Group();
    if (children.length) result.add(...children);
    return result;
  };
  function dispose() {
    geometries.forEach(item => item.dispose());
    materials.forEach(item => item.dispose());
    textures.forEach(item => item.dispose());
    geometries.clear();
    materials.clear();
    textures.length = 0;
  }
  return { THREE, geometry, material, mesh, sphere, ball, box, rod, cone, ring, texture, at, group, dispose };
}

function outfitPart(kit, part) {
  const { ball, box, rod, cone, ring, at } = kit;
  let object;
  if (part.kind === 'ball') object = ball(part.color, part.r * part.scale[0], part.r * part.scale[1], part.r * part.scale[2]);
  else if (part.kind === 'box') object = box(part.color, ...part.size);
  else if (part.kind === 'rod') object = rod(part.color, part.r, part.h);
  else if (part.kind === 'cone') object = cone(part.color, part.r, part.h);
  else if (part.kind === 'ring') {
    object = ring(part.color, part.r, part.tube, {}, part.flat || part.r <= 30 ? Math.PI * 2 : Math.PI);
    if (part.flat) object.rotation.x = Math.PI / 2;
  } else {
    object = rod(part.color, part.r, 2);
    object.rotation.x = Math.PI / 2;
  }
  if (part.tilt) object.rotation.z = -part.tilt * Math.PI / 180;
  return at(object, ...part.at);
}

export function createBison(kit, outfit) {
  const { THREE, ball, rod, ring, at, group } = kit;
  const fur = outfit.fur || ['#6a4128', '#8a5a36'];
  const gold = outfit.fur ? { metalness: 0.45, roughness: 0.4 } : {};
  const root = group();
  const stump = group(
    at(rod('#8a5c34', 40, 26), 0, -59, -14),
    at(rod('#d8a86a', 38, 1.5), 0, -45.5, -14),
    at(ring('#b8884c', 22, 1.4), 0, -44.4, -14),
    at(ring('#b8884c', 11, 1.4), 0, -44.4, -14),
  );
  stump.children[2].rotation.x = stump.children[3].rotation.x = Math.PI / 2;
  const post = at(rod('#6e4626', 18, 1), 0, 0, -18);
  root.add(stump, post);

  const body = group();
  const torso = at(ball(fur[0], 35, 31, 30, gold), 0, -20, -16);
  const belly = at(ball(fur[1], 22, 22, 14, gold), 0, -26, 6);
  body.add(torso, belly);
  for (const side of [-1, 1]) {
    body.add(
      at(ball('#2e1c10', 12, 9, 15), side * 19, -41, 4),
      at(ball(fur[0], 10, 16, 10, gold), side * 27, -23, -2),
    );
  }
  const tail = group(at(rod(fur[0], 3.4, 26), 13, 0, 0), at(ball('#2e1c10', 5.5, 8, 5.5), 26, 0, 0));
  tail.children[0].rotation.z = Math.PI / 2;
  at(tail, 28, -22, -22);
  body.add(tail);

  const head = group();
  head.add(ball(fur[0], 35, 34, 31, gold));
  for (const side of [-1, 1]) {
    const ear = at(ball(fur[0], 12, 8, 6, gold), side * 35, 6, -6);
    ear.rotation.z = -side * 0.5;
    const inner = at(ball('#c89a6c', 7, 4, 3), side * 37, 6, -1);
    inner.rotation.z = -side * 0.5;
    const horn = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 23, 18, -2), new THREE.Vector3(side * 41, 24, -2), new THREE.Vector3(side * 36, 44, -2),
    ]);
    const hornMesh = new THREE.Mesh(kit.geometry(`horn${side}`, () => new THREE.TubeGeometry(horn, 14, 4.6, 10)), kit.material('#efe2c0', { roughness: 0.45 }));
    hornMesh.castShadow = true;
    head.add(ear, inner, hornMesh, at(ball('#efe2c0', 4.6), side * 36, 44, -2));
  }
  [[-14, 27, 9, 12], [0, 32, 7, 15], [14, 27, 9, 12], [-7, 22, 21, 11], [8, 22, 21, 11], [-24, 18, 8, 10], [24, 18, 8, 10], [0, -28, 12, 13], [-10, -24, 14, 9], [10, -24, 14, 9]]
    .filter(([, y]) => !(outfit.hat && y >= 22))
    .forEach(([x, y, z, r]) => head.add(at(ball(fur[1], r, r, r, gold), x, y, z)));

  const eyes = [-13, 13].map(x => {
    const white = at(ball('#ffffff', 9.5, 10.5, 6, { roughness: 0.25 }), x, 5, 27);
    const pupil = at(ball('#1c100a', 4.8, 5.2, 3, { roughness: 0.15 }), x, 5, 32.5);
    const glint = at(ball('#ffffff', 1.7, 1.7, 1, { basic: true }), x - 1.5, 7, 35.6);
    const lid = group();
    const arc = ring('#24140a', 6, 1.7, {}, Math.PI);
    lid.add(arc);
    at(lid, x, 3, 34);
    head.add(white, pupil, glint, lid);
    return { x, white, pupil, glint, lid };
  });
  const brows = [-1, 1].map(side => {
    const brow = at(rod('#24140a', 1.7, 15), side * 13, 17, 33);
    brow.rotation.z = Math.PI / 2 - side * 0.35;
    head.add(brow);
    return brow;
  });
  head.add(at(ball('#c89a6c', 26, 18, 15), 0, -14, 25));
  for (const side of [-1, 1]) head.add(at(ball('#4a2c18', 3.4, 4.4, 2), side * 9, -8, 39.5));
  const mouth = group(at(ball('#3a1410', 13, 11, 4), 0, 0, 0), at(ball('#f06a78', 8, 4.5, 3), 0, -5, 2.5));
  at(mouth, 0, -20, 38);
  const smile = group(ring('#4a2c18', 10, 1.6, {}, Math.PI * 0.56));
  smile.children[0].rotation.z = Math.PI * 1.22;
  at(smile, 0, -13, 40);
  head.add(mouth, smile);
  outfit.parts.forEach(part => head.add(outfitPart(kit, part)));
  at(head, 0, 16, -8);
  body.add(head);
  root.add(body);

  const state = { open: 0 };
  function update(goal, bison, dt) {
    const { mood = 'idle', look, time = 0 } = bison;
    at(root, toX(goal.x), toY(goal.y), 0);
    const height = toY(goal.y) - 66 - GROUND_Y;
    // A bison high up sits on a floating stump, so no long post crosses the play area.
    post.visible = height > 0 && goal.y >= 300;
    post.scale.y = Math.max(1, height + 8);
    post.position.y = -66 - height / 2;
    const breathe = Math.sin(time * 2.4);
    body.position.y = mood === 'happy' ? Math.abs(Math.sin(time * 9)) * 9 : 0;
    torso.scale.set(35 + breathe * 0.6, 31 + breathe, 30);
    tail.rotation.z = Math.sin(time * (mood === 'happy' ? 12 : 4)) * 0.45;
    const lx = look ? Math.max(-1, Math.min(1, (look[0] - goal.x) / 220)) : 0;
    const ly = look ? Math.max(-1, Math.min(1, (goal.y - 16 - look[1]) / 220)) : 0;
    head.rotation.y = lx * 0.28;
    head.rotation.x = -ly * 0.22;
    head.rotation.z = mood === 'sad' ? Math.sin(time * 6) * 0.08 : 0;
    const blink = Math.sin(time * 1.7) > 0.985;
    const shut = mood === 'happy' || blink;
    for (const eye of eyes) {
      eye.white.visible = eye.pupil.visible = eye.glint.visible = !shut;
      eye.lid.visible = shut;
      eye.pupil.position.set(eye.x + lx * 3.6, 5 + ly * 3.8, 32.5);
      eye.glint.position.set(eye.x + lx * 3.6 - 1.5, 7 + ly * 3.8, 35.6);
    }
    brows.forEach(brow => { brow.visible = mood === 'sad'; });
    const target = mood === 'open' ? 1 : mood === 'happy' ? 0.25 + Math.abs(Math.sin(time * 14)) * 0.5 : 0;
    state.open += (target - state.open) * Math.min(1, dt * 14 || 1);
    mouth.visible = state.open > 0.08;
    mouth.scale.set(1, state.open, 1);
    smile.visible = !mouth.visible;
    smile.rotation.z = mood === 'sad' ? Math.PI : 0;
    smile.position.y = mood === 'sad' ? -33 : -13;
  }
  return { root, update };
}

const candyMaps = new WeakMap();

function wrapperTexture(kit, wrapper) {
  const [base, accent] = wrapper.colors;
  if (!candyMaps.has(kit)) candyMaps.set(kit, new Map());
  const cache = candyMaps.get(kit);
  if (cache.has(wrapper.id)) return cache.get(wrapper.id);
  const map = kit.texture(256, (ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = accent;
    ctx.strokeStyle = accent;
    if (wrapper.pattern === 'stripes') for (let i = 0; i < 8; i += 1) ctx.fillRect(i * size / 8, 0, size / 18, size);
    else if (wrapper.pattern === 'swirl') {
      ctx.lineWidth = size / 14;
      for (let i = -8; i < 16; i += 2) {
        ctx.beginPath();
        ctx.moveTo(i * size / 8, 0);
        ctx.quadraticCurveTo((i + 1.6) * size / 8, size / 2, (i + 4) * size / 8, size);
        ctx.stroke();
      }
    } else if (wrapper.pattern === 'dots') {
      for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) {
        ctx.beginPath();
        ctx.arc(x * size / 8 + (y % 2) * size / 16 + 8, y * size / 8 + 16, size / 40, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (wrapper.pattern === 'star') {
      for (let k = 0; k < 4; k += 1) {
        const cx = size * (0.125 + k * 0.25);
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const a = -Math.PI / 2 + i * Math.PI / 5;
          const r = i % 2 ? size / 22 : size / 9;
          ctx.lineTo(cx + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
        }
        ctx.fill();
      }
    }
  });
  cache.set(wrapper.id, map);
  return map;
}

export function createCandy(kit, wrapper) {
  const { THREE, ball, cone, at, group } = kit;
  const accent = wrapper.colors[1];
  const map = wrapperTexture(kit, wrapper);
  const shine = wrapper.id === 'gold' ? { metalness: 0.55, roughness: 0.25 } : { roughness: 0.22 };
  const core = new THREE.Mesh(kit.sphere(), new THREE.MeshStandardMaterial({ map, ...shine }));
  core.scale.set(18, 18, 18);
  core.castShadow = true;
  core.rotation.y = -Math.PI / 2;
  const root = group(core);
  for (const side of [-1, 1]) {
    const end = cone(accent, 10, 13, { roughness: 0.35 });
    end.rotation.z = side * Math.PI / 2;
    end.scale.z = 4;
    root.add(at(end, side * 21, 0, 0));
  }
  root.add(at(ball('#ffffff', 4.5, 3, 1.5, { basic: true, transparent: true, opacity: 0.6 }), -6, 8, 16.5));
  return { root, dispose: () => core.material.dispose() };
}

/* A rope whose tube follows a polyline every frame. */
export function createCord(kit, { segments = 24, sides = 7, radius = 3.6, colors = ['#8a5a2c', '#e8c48a'] } = {}) {
  const { THREE } = kit;
  const count = (segments + 1) * sides;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const tint = new Float32Array(count * 3);
  const shades = colors.map(color => new THREE.Color(color));
  const index = [];
  for (let i = 0; i <= segments; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const shade = shades[(i + j) % 3 === 0 ? 1 : 0];
      shade.toArray(tint, (i * sides + j) * 3);
      if (i < segments) {
        const a = i * sides + j;
        const b = i * sides + (j + 1) % sides;
        index.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, transparent: true });
  const root = new THREE.Mesh(geometry, material);
  root.castShadow = true;
  root.frustumCulled = false;

  // Points are screen coordinates.
  function shape(points, z = 0, opacity = 1) {
    const last = points.length - 1;
    for (let i = 0; i <= segments; i += 1) {
      const at = i / segments * last;
      const k = Math.min(last - 1, Math.floor(at));
      const t = at - k;
      const x = toX(points[k][0] + (points[k + 1][0] - points[k][0]) * t);
      const y = toY(points[k][1] + (points[k + 1][1] - points[k][1]) * t);
      let dx = points[k + 1][0] - points[k][0];
      let dy = points[k][1] - points[k + 1][1];
      const length = Math.hypot(dx, dy) || 1;
      dx /= length;
      dy /= length;
      for (let j = 0; j < sides; j += 1) {
        const a = j / sides * Math.PI * 2;
        const nx = -dy * Math.cos(a);
        const ny = dx * Math.cos(a);
        const nz = Math.sin(a);
        const o = (i * sides + j) * 3;
        positions[o] = x + nx * radius;
        positions[o + 1] = y + ny * radius;
        positions[o + 2] = z + nz * radius;
        normals[o] = nx;
        normals[o + 1] = ny;
        normals[o + 2] = nz;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
    material.opacity = opacity;
  }
  return { root, shape, dispose: () => { geometry.dispose(); material.dispose(); } };
}

export function starModel(kit) {
  const { THREE, group, geometry, material } = kit;
  const shape = geometry('star', () => {
    const outline = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) {
      const a = Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 8 : 17;
      if (i) outline.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else outline.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const solid = new THREE.ExtrudeGeometry(outline, { depth: 5, bevelEnabled: true, bevelSize: 2.5, bevelThickness: 2.5, bevelSegments: 2 });
    solid.center();
    return solid;
  });
  const star = new THREE.Mesh(shape, material('#ffcc2a', { emissive: '#b87800', emissiveIntensity: 0.55, metalness: 0.35, roughness: 0.3 }));
  star.castShadow = true;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(kit), color: '#fff0a0', transparent: true, depthWrite: false, opacity: 0.55 }));
  glow.scale.set(64, 64, 1);
  glow.position.z = -8;
  return { root: group(glow, star), star, dispose: () => glow.material.dispose() };
}

let glows = new WeakMap();
export function glowTexture(kit) {
  if (!glows.has(kit)) {
    glows.set(kit, kit.texture(128, (ctx, size) => {
      const fill = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      fill.addColorStop(0, '#ffffffff');
      fill.addColorStop(0.35, '#ffffff88');
      fill.addColorStop(1, '#ffffff00');
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, size, size);
    }));
  }
  return glows.get(kit);
}

export function bubbleModel(kit) {
  const { THREE, group, ball, at, ring } = kit;
  const shell = new THREE.Mesh(kit.sphere(), new THREE.MeshPhysicalMaterial({ color: '#c8f0ff', transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false }));
  shell.scale.set(31, 31, 31);
  const rim = ring('#e8fbff', 31, 1.3, { basic: true, transparent: true, opacity: 0.85 });
  const shine = at(ball('#ffffff', 8, 4, 2, { basic: true, transparent: true, opacity: 0.85 }), -13, 15, 24);
  shine.rotation.z = 0.7;
  shell.renderOrder = 3;
  return { root: group(shell, rim, shine, at(ball('#ffffff', 3, 3, 1, { basic: true }), 15, -14, 24)), dispose: () => shell.material.dispose() };
}

export function anchorModel(kit, rope) {
  const { ball, ring, rod, box, cone, at, group } = kit;
  const root = group();
  let wheel = null;
  let halo = null;
  if (rope.winch) {
    wheel = group(ring('#8a96aa', 21, 4, { metalness: 0.5, roughness: 0.35 }));
    for (let k = 0; k < 4; k += 1) {
      const spoke = rod('#6a768a', 2.4, 40);
      spoke.rotation.z = k * Math.PI / 4;
      wheel.add(spoke);
    }
    wheel.add(at(ball('#ffd23d', 8, 8, 6, { metalness: 0.4 }), 0, 0, 4));
    root.add(at(wheel, 0, 0, -6));
    const up = cone('#ffffff', 6, 10);
    const down = cone('#ffffff', 6, 10);
    down.rotation.z = Math.PI;
    root.add(at(up, 35, 9, 0), at(down, 35, -9, 0));
  } else {
    const color = rope.grab ? '#ffd23d' : rope.pin ? '#e8453c' : '#9a6a3c';
    const size = rope.pin ? 16 : 11;
    root.add(at(ball(color, size, size, size * 0.8, { roughness: 0.4 }), 0, 0, -3));
    root.add(at(ring('#3a2210', size, 2), 0, 0, -3));
  }
  if (rope.grab) {
    halo = group();
    const dashes = Math.round(rope.grab * 0.22);
    for (let i = 0; i < dashes; i += 1) {
      const a = i / dashes * Math.PI * 2;
      const dash = box('#ffffff', 10, 3, 3, { basic: true, transparent: true, opacity: 0.7 });
      dash.rotation.z = a + Math.PI / 2;
      halo.add(at(dash, Math.cos(a) * rope.grab, Math.sin(a) * rope.grab, -12));
    }
    root.add(halo);
  }
  return { root, wheel, halo };
}

export function railModel(kit, rail) {
  const { rod, ball, at, group } = kit;
  const [x1, y1, x2, y2] = rail;
  const length = Math.hypot(x2 - x1, y2 - y1);
  const bar = rod('#c8a064', 6, length, { metalness: 0.3, roughness: 0.45 });
  bar.rotation.z = Math.atan2(x2 - x1, y2 - y1);
  return group(
    at(bar, toX((x1 + x2) / 2), toY((y1 + y2) / 2), -16),
    at(ball('#6e4a2a', 10), toX(x1), toY(y1), -16),
    at(ball('#6e4a2a', 10), toX(x2), toY(y2), -16),
  );
}

export function thornModel(kit, thorn) {
  const { rod, cone, ball, at, group } = kit;
  const length = thorn.length;
  const root = group();
  const stem = rod('#4a3426', 8, length);
  stem.rotation.z = Math.PI / 2;
  root.add(stem, at(ball('#4a3426', 8), -length / 2, 0, 0), at(ball('#4a3426', 8), length / 2, 0, 0));
  const count = Math.max(2, Math.round(length / 14));
  for (let i = 0; i <= count; i += 1) {
    const x = -length / 2 + length * i / count;
    const spike = cone('#efe8d4', 4.5, 15, { roughness: 0.4 });
    const a = i * 2.4;
    spike.rotation.x = a;
    root.add(at(spike, x, Math.cos(a) * 11, Math.sin(a) * 11));
    if (i % 2 === 0) root.add(at(ball('#5a7a2a', 7, 5, 9), x + 5, Math.cos(a + 2.4) * 6, Math.sin(a + 2.4) * 6));
  }
  return root;
}

export function mushroomModel(kit, shape) {
  const { THREE, geometry, material, rod, ball, at, group } = kit;
  const length = Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1);
  const dome = new THREE.Mesh(geometry('dome', () => new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)), material('#e0483c', { roughness: 0.4 }));
  dome.scale.set(length / 2 + 10, 20, 24);
  dome.position.y = -9;
  dome.castShadow = true;
  const under = rod('#f4e8d0', 1, 3);
  under.scale.set(length / 2 + 9, 3, 23);
  const cap = group(dome, at(under, 0, -9, 0), at(rod('#f4e8d0', 9, 18, {}, 0.8), 0, -18, 0));
  for (let i = 0; i < 6; i += 1) {
    const u = -0.72 + i * 0.29;
    const v = i % 2 ? 0.45 : 0.1;
    const h = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    cap.add(at(ball('#fff6ee', 6, 3, 6), u * (length / 2 + 10), h * 20 - 9, v * 24));
  }
  const root = group(cap);
  root.position.set(toX(shape.x), toY(shape.y), 0);
  root.rotation.z = -shape.angle;
  return { root, cap };
}

export function bellowsModel(kit, bellows) {
  const { THREE, rod, box, at, group, geometry, mesh } = kit;
  const fan = geometry('fan', () => {
    const outline = new THREE.Shape();
    outline.moveTo(-30, -24);
    outline.lineTo(14, -7);
    outline.lineTo(14, 7);
    outline.lineTo(-30, 24);
    const solid = new THREE.ExtrudeGeometry(outline, { depth: 18, bevelEnabled: true, bevelSize: 2, bevelThickness: 2 });
    solid.translate(0, 0, -9);
    return solid;
  });
  const leather = mesh(fan, '#d8703a', {});
  const folds = [-20, -10, 0].map((x, i) => at(box('#8a3c18', 3, 32 - i * 7, 24), x - 4, 0, 0));
  const nozzle = rod('#7a8498', 6, 20, { metalness: 0.55, roughness: 0.35 });
  nozzle.rotation.z = Math.PI / 2;
  const boards = [-1, 1].map(side => {
    const board = box('#8a5a2c', 50, 7, 24);
    return { board, side };
  });
  const squeeze = group(leather, ...folds);
  const root = group(squeeze, at(nozzle, 23, 0, 0), ...boards.map(b => b.board));
  root.position.set(toX(bellows.x), toY(bellows.y), 0);
  root.rotation.z = -bellows.angle * Math.PI / 180;
  function update(press) {
    squeeze.scale.y = 1 - press * 0.55;
    boards.forEach(({ board, side }) => {
      board.position.set(-7, side * (17.5 - press * 9), 0);
      board.rotation.z = -side * (0.36 - press * 0.22);
    });
  }
  update(0);
  return { root, update };
}

export function logModel(kit, x, y, color, exit) {
  const { ring, rod, ball, cone, at, group } = kit;
  const bark = rod('#6e4222', 34, 30);
  bark.rotation.x = Math.PI / 2;
  const hole = rod('#1e0e06', 24, 2);
  hole.rotation.x = Math.PI / 2;
  const swirl = group();
  for (let i = 0; i < 3; i += 1) {
    const arc = ring(color, 8 + i * 5, 1.8, { basic: true }, Math.PI * 1.2);
    arc.rotation.z = i * 2.1;
    swirl.add(arc);
  }
  const root = group(at(bark, 0, 0, -28), at(ring('#8a5a2c', 28, 7), 0, 0, -12), at(hole, 0, 0, -12), at(swirl, 0, 0, -9), at(ball('#5a7a2a', 14, 7, 10), -18, 30, -16));
  if (exit !== undefined) {
    const a = -exit * Math.PI / 180;
    const arrow = cone(color, 8, 16, { basic: true });
    arrow.rotation.z = a - Math.PI / 2;
    root.add(at(arrow, Math.cos(a) * 46, Math.sin(a) * 46, 0));
  }
  root.position.set(toX(x), toY(y), 0);
  return { root, swirl, spin: exit === undefined ? -3 : 3 };
}

export function switchModel(kit, button) {
  const { THREE, geometry, material, cone, rod, at, group } = kit;
  const crystal = new THREE.Mesh(geometry('crystal', () => new THREE.OctahedronGeometry(1)), material('#7ad8ff', { emissive: '#1a7aa8', emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.2 }));
  crystal.scale.set(17, 25, 17);
  crystal.castShadow = true;
  const arrow = cone('#ffffff', 7, 12, { basic: true });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(kit), color: '#7ad8ff', transparent: true, depthWrite: false, opacity: 0.6 }));
  halo.scale.set(90, 90, 1);
  const root = group(halo, crystal, at(arrow, 0, 0, 20), at(rod('#4a5468', 14, 5), 0, -27, 0), at(rod('#4a5468', 14, 5), 0, 27, 0));
  root.position.set(toX(button.x), toY(button.y), 0);
  function update(gravity, time) {
    crystal.rotation.y = time * 1.6;
    crystal.material = material(gravity > 0 ? '#7ad8ff' : '#d88aff', { emissive: gravity > 0 ? '#1a7aa8' : '#7a2aa8', emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.2 });
    halo.material.color.set(gravity > 0 ? '#7ad8ff' : '#d88aff');
    arrow.rotation.z = gravity > 0 ? Math.PI : 0;
  }
  return { root, update, dispose: () => halo.material.dispose() };
}

export function spiderModel(kit) {
  const { ball, rod, at, group } = kit;
  const glow = { emissive: '#7a3a9a', emissiveIntensity: 0.55 };
  const root = group(at(ball('#4a2a58', 11, 12, 10, glow), 0, -3, 0), at(ball('#64407a', 8, 8, 8, glow), 0, 8, 3));
  for (const x of [-3.4, 3.4]) root.add(at(ball('#ffffff', 3, 3, 2, { basic: true }), x, 9, 10), at(ball('#d81c1c', 1.4, 1.4, 1, { basic: true }), x, 9, 12));
  const legs = [];
  for (let i = 0; i < 4; i += 1) {
    for (const side of [-1, 1]) {
      const leg = group();
      const upper = rod('#3c2448', 1.8, 15, glow);
      upper.rotation.z = -side * 1.05;
      const lower = rod('#3c2448', 1.6, 11, glow);
      lower.rotation.z = side * 0.5;
      leg.add(at(upper, side * 6.5, 3.6, 0), at(lower, side * 15.5, 3, 0));
      at(leg, side * 6, 7 - i * 6, 0);
      legs.push({ leg, phase: i * 1.7 + (side > 0 ? 3 : 0), side });
      root.add(leg);
    }
  }
  function update(time, awake) {
    legs.forEach(({ leg, phase, side }) => {
      leg.rotation.z = side * (awake ? Math.sin(time * 14 + phase) * 0.25 : 0);
    });
  }
  return { root, update };
}
