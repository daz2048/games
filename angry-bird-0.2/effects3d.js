import { canvasTexture } from './shapes3d.js';

const DEBRIS = {
  wood: { colors: [0xc98a45, 0x9a6230, 0xe0ac68], shape: [9, 2.6, 3], bounce: 0.35 },
  stone: { colors: [0x9ba3a8, 0x737b83, 0xc2c9ce], shape: [5, 4, 4.5], bounce: 0.2 },
  glass: { colors: [0xc8f6ff, 0x8fe3f7, 0xffffff], shape: [6, 4.4, 0.7], bounce: 0.3 },
};
const between = (low, high) => low + Math.random() * (high - low);
const pick = list => list[Math.floor(Math.random() * list.length)];

export function createEffects(THREE, { scene, ground }) {
  const scale = { value: 1100 };

  // Fixed-size ring buffer of camera-facing particles drawn in one call.
  function particles(capacity, blending) {
    const position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
    const tone = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4);
    const size = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setAttribute('tone', tone);
    geometry.setAttribute('size', size);
    const material = new THREE.ShaderMaterial({
      uniforms: { scale }, transparent: true, depthWrite: false, blending,
      vertexShader: `attribute vec4 tone; attribute float size; uniform float scale; varying vec4 vTone;
        void main() { vTone = tone; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vTone;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vTone.rgb, vTone.a * smoothstep(1.0, 0.25, d)); }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 5;
    scene.add(points);
    const slots = Array.from({ length: capacity }, () => ({ life: 0 }));
    let cursor = 0;
    return {
      emit(options) {
        const slot = slots[cursor];
        cursor = (cursor + 1) % capacity;
        Object.assign(slot, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 10, grow: 0, gravity: 0, drag: 1, alpha: 1, color: 0xffffff }, options);
        slot.max = slot.life;
      },
      clear() { slots.forEach(slot => { slot.life = 0; }); },
      update(step) {
        slots.forEach((slot, i) => {
          if (slot.life <= 0) { size.array[i] = 0; tone.array[i * 4 + 3] = 0; return; }
          slot.life -= step;
          const slow = Math.exp(-slot.drag * step);
          slot.vx *= slow;
          slot.vy = slot.vy * slow - slot.gravity * step;
          slot.vz *= slow;
          slot.x += slot.vx * step;
          slot.y += slot.vy * step;
          slot.z += slot.vz * step;
          slot.size += slot.grow * step;
          position.setXYZ(i, slot.x, slot.y, slot.z);
          tone.setXYZW(i, ((slot.color >> 16) & 255) / 255, ((slot.color >> 8) & 255) / 255, (slot.color & 255) / 255, slot.alpha * Math.max(0, slot.life / slot.max));
          size.array[i] = Math.max(0, slot.size);
        });
        position.needsUpdate = true;
        tone.needsUpdate = true;
        size.needsUpdate = true;
      },
    };
  }

  const smoke = particles(260, THREE.NormalBlending);
  const glow = particles(200, THREE.AdditiveBlending);

  // ---------- debris ----------
  const CHUNKS = 150;
  const chunks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.55, flatShading: true }), CHUNKS,
  );
  chunks.castShadow = true;
  chunks.frustumCulled = false;
  const color = new THREE.Color();
  const dummy = new THREE.Object3D();
  const pieces = Array.from({ length: CHUNKS }, (_, i) => {
    chunks.setColorAt(i, color.set(0xffffff));
    return { life: 0, shape: [1, 1, 1] };
  });
  scene.add(chunks);
  let nextChunk = 0;

  function throwChunk(x, y, z, tone, shape, bounce, force) {
    const piece = pieces[nextChunk];
    const size = between(0.6, 1.35);
    Object.assign(piece, {
      x, y, z, vx: between(-force, force), vy: between(-force * 0.2, force * 1.3), vz: between(-force * 0.4, force * 0.7),
      rx: between(0, 6), rz: between(0, 6), sx: between(-9, 9), sz: between(-9, 9), life: between(1, 1.9), bounce,
      shape: shape.map(side => side * size),
    });
    chunks.setColorAt(nextChunk, color.set(tone));
    chunks.instanceColor.needsUpdate = true;
    nextChunk = (nextChunk + 1) % CHUNKS;
  }

  function updateChunks(step) {
    pieces.forEach((piece, i) => {
      if (piece.life > 0) {
        piece.life -= step;
        piece.vy -= 900 * step;
        piece.x += piece.vx * step;
        piece.y += piece.vy * step;
        piece.z += piece.vz * step;
        if (piece.y < ground + 2 && piece.vy < 0) {
          piece.y = ground + 2;
          piece.vy *= -piece.bounce;
          piece.vx *= 0.6;
          piece.vz *= 0.6;
          piece.sx *= 0.5;
          piece.sz *= 0.5;
        }
        piece.rx += piece.sx * step;
        piece.rz += piece.sz * step;
      }
      const fade = Math.max(0, Math.min(1, piece.life * 3));
      dummy.position.set(piece.x || 0, piece.y || 0, piece.z || 0);
      dummy.rotation.set(piece.rx || 0, 0, piece.rz || 0);
      dummy.scale.set(piece.shape[0] * fade, piece.shape[1] * fade, piece.shape[2] * fade);
      dummy.updateMatrix();
      chunks.setMatrixAt(i, dummy.matrix);
    });
    chunks.instanceMatrix.needsUpdate = true;
  }

  // ---------- rings, flash and score labels ----------
  const ringShape = new THREE.RingGeometry(0.8, 1, 56);
  const rings = Array.from({ length: 5 }, () => {
    const mesh = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
    }));
    mesh.visible = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    return { mesh, life: 0, max: 1, radius: 1 };
  });
  function ring(x, y, radius, tone, life = 0.35) {
    const slot = rings.reduce((oldest, item) => (item.life < oldest.life ? item : oldest));
    Object.assign(slot, { life, max: life, radius });
    slot.mesh.position.set(x, y, 24);
    slot.mesh.material.color.set(tone);
  }

  // Always in the scene, so the first explosion does not recompile every material.
  const flash = new THREE.PointLight(0xff9a3c, 0, 520, 1.2);
  scene.add(flash);
  let flashLife = 0;

  const labelTextures = new Map();
  function labelTexture(points) {
    if (!labelTextures.has(points)) {
      labelTextures.set(points, canvasTexture(THREE, 320, 112, (g, w, h) => {
        g.font = '900 68px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 16;
        g.strokeStyle = '#2b1c12';
        g.strokeText(`+${points}`, w / 2, h / 2);
        const fill = g.createLinearGradient(0, 20, 0, h - 20);
        fill.addColorStop(0, '#fffbe0');
        fill.addColorStop(1, points >= 5000 ? '#ffb62e' : '#ffe9a0');
        g.fillStyle = fill;
        g.fillText(`+${points}`, w / 2, h / 2);
      }));
    }
    return labelTextures.get(points);
  }
  const labels = Array.from({ length: 14 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    sprite.visible = false;
    sprite.renderOrder = 10;
    scene.add(sprite);
    return { sprite, life: 0 };
  });
  let nextLabel = 0;

  return {
    setScale(value) { scale.value = value; },
    ring,
    dust(x, y, power) {
      for (let i = 0; i < 2 + power * 5; i += 1) {
        smoke.emit({
          x: x + between(-5, 5), y: y + between(-3, 3), z: between(8, 26), vx: between(-60, 60) * power, vy: between(5, 45) * power,
          size: 9 + power * 9, grow: 26, life: between(0.35, 0.7), drag: 2, alpha: 0.42, color: pick([0xe8dcc2, 0xd6c6a4]),
        });
      }
    },
    trail(x, y, tone) {
      smoke.emit({ x, y, z: -14, size: 10, grow: -8, life: 0.75, alpha: 0.6, color: tone, vy: between(-6, 6) });
    },
    ember(x, y) {
      if (Math.random() < 0.5) glow.emit({ x: x + between(-14, 14), y: y + between(-12, 16), z: 22, vx: between(-25, 25), vy: between(10, 70), gravity: 120, size: between(4, 9), life: between(0.15, 0.4), color: pick([0xffc04a, 0xff7a22, 0xfff0a8]) });
    },
    shatter(x, y, rotation, material, [width, height]) {
      const spec = DEBRIS[material];
      const count = Math.min(26, 8 + Math.round((width * height) / 260));
      for (let i = 0; i < count; i += 1) {
        const px = between(-width / 2, width / 2);
        const py = between(-height / 2, height / 2);
        throwChunk(
          x + px * Math.cos(rotation) + py * Math.sin(rotation), y - px * Math.sin(rotation) + py * Math.cos(rotation), between(-16, 18),
          pick(spec.colors), spec.shape, spec.bounce, 150,
        );
      }
      for (let i = 0; i < 6; i += 1) {
        const target = material === 'glass' ? glow : smoke;
        target.emit({
          x: x + between(-width, width) * 0.35, y: y + between(-height, height) * 0.35, z: 20, vx: between(-50, 50), vy: between(0, 50),
          size: material === 'glass' ? between(4, 10) : 24, grow: material === 'glass' ? -6 : 34, life: between(0.4, 0.8), alpha: material === 'glass' ? 0.9 : 0.4,
          color: material === 'glass' ? 0xd6f8ff : material === 'stone' ? 0xc5cbd1 : 0xe0c49a,
        });
      }
    },
    pop(x, y, big) {
      const power = big ? 1.5 : 1;
      for (let i = 0; i < 16 * power; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = between(30, 130) * power;
        smoke.emit({
          x, y, z: between(0, 24), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 3, size: between(18, 34) * power, grow: 20,
          life: between(0.4, 0.8), alpha: 0.75, color: pick([0xffffff, 0xf0dcc0, 0xc79a6c]),
        });
        glow.emit({ x, y, z: 26, vx: Math.cos(angle) * speed * 2.4, vy: Math.sin(angle) * speed * 2.4, drag: 2, gravity: 160, size: between(5, 10), life: between(0.4, 0.8), color: pick([0xffe26a, 0xffb45a]) });
      }
      ring(x, y, 52 * power, 0xffe0a0);
    },
    explode(x, y, radius) {
      for (let i = 0; i < 44; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = between(20, 260);
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        if (i < 24) glow.emit({ x, y, z: between(0, 40), vx, vy, drag: 4, size: between(34, 78), grow: 30, life: between(0.25, 0.55), alpha: 0.8, color: pick([0xff8a1f, 0xffc545, 0xff5a1a]) });
        if (i < 20) smoke.emit({ x, y, z: between(-10, 30), vx: vx * 0.6, vy: vy * 0.6 + 25, drag: 2.4, size: between(34, 60), grow: 55, life: between(0.7, 1.5), alpha: 0.6, color: pick([0x3a3634, 0x5a524c, 0x77706a]) });
        glow.emit({ x, y, z: 30, vx: vx * 2.6, vy: vy * 2.6, drag: 1.6, gravity: 320, size: between(4, 9), life: between(0.5, 1), color: 0xffd27a });
      }
      ring(x, y, radius * 1.25, 0xffc46a, 0.42);
      ring(x, y, radius * 0.8, 0xffffff, 0.24);
      flash.position.set(x, y, 90);
      flashLife = 1;
    },
    score(points, x, y) {
      const label = labels[nextLabel];
      nextLabel = (nextLabel + 1) % labels.length;
      const large = points >= 5000 ? 1.35 : 1;
      Object.assign(label, { life: 1.1, x: Math.max(-430, Math.min(430, x)), y: Math.min(225, y + 14), size: large });
      label.sprite.material.map = labelTexture(points);
      label.sprite.material.needsUpdate = true;
    },
    clear() {
      smoke.clear();
      glow.clear();
      pieces.forEach(piece => { piece.life = 0; });
      rings.forEach(item => { item.life = 0; });
      labels.forEach(label => { label.life = 0; });
      flashLife = 0;
    },
    update(step) {
      smoke.update(step);
      glow.update(step);
      updateChunks(step);
      rings.forEach(item => {
        item.life -= step;
        item.mesh.visible = item.life > 0;
        if (!item.mesh.visible) return;
        const progress = 1 - item.life / item.max;
        item.mesh.scale.setScalar(item.radius * (0.2 + 0.8 * Math.sqrt(progress)));
        item.mesh.material.opacity = (1 - progress) * 0.85;
      });
      flashLife = Math.max(0, flashLife - step * 3.2);
      flash.intensity = flashLife * 2600;
      labels.forEach(label => {
        label.life -= step;
        label.sprite.visible = label.life > 0;
        if (!label.sprite.visible) return;
        const age = 1.1 - label.life;
        const pop = Math.min(1, age * 9) * (1 + Math.max(0, 0.18 - age) * 1.4);
        label.sprite.position.set(label.x, label.y + 44 * Math.sqrt(age), 60);
        label.sprite.scale.set(86 * label.size * pop, 30 * label.size * pop, 1);
        label.sprite.material.opacity = Math.min(1, label.life * 3);
      });
    },
  };
}
