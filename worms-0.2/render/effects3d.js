// Explosions, smoke, sparks, debris, splashes and floating numbers.
import * as THREE from '#render/three';
import { TEAM_COLORS } from '#render/models3d';

const between = (low, high) => low + Math.random() * (high - low);
const pick = list => list[Math.floor(Math.random() * list.length)];

export function createEffects({ scene, theme, waterY }) {
  const root = new THREE.Group();
  scene.add(root);
  const scale = { value: 1000 };
  const floaters = [];
  let palette = theme.terrain;

  // A fixed-size ring buffer of camera-facing particles drawn in one call.
  function particles(capacity, blending, order) {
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
          gl_FragColor = vec4(vTone.rgb, vTone.a * smoothstep(1.0, 0.2, d)); }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = order;
    root.add(points);
    const slots = Array.from({ length: capacity }, () => ({ life: 0 }));
    const color = new THREE.Color();
    let cursor = 0;
    return {
      emit(options) {
        const slot = slots[cursor];
        cursor = (cursor + 1) % capacity;
        Object.assign(slot, { x: 0, y: 0, z: 26, vx: 0, vy: 0, vz: 0, life: 1, size: 10, grow: 0, gravity: 0, drag: 1, alpha: 1, color: 0xffffff }, options);
        slot.max = slot.life;
      },
      update(dt) {
        slots.forEach((slot, i) => {
          if (slot.life <= 0) {
            size.array[i] = 0;
            tone.array[i * 4 + 3] = 0;
            return;
          }
          slot.life -= dt;
          const slow = Math.exp(-slot.drag * dt);
          slot.vx *= slow;
          slot.vy = slot.vy * slow - slot.gravity * dt;
          slot.vz *= slow;
          slot.x += slot.vx * dt;
          slot.y += slot.vy * dt;
          slot.z += slot.vz * dt;
          slot.size += slot.grow * dt;
          position.setXYZ(i, slot.x, slot.y, slot.z);
          color.set(slot.color);
          tone.setXYZW(i, color.r, color.g, color.b, slot.alpha * Math.max(0, slot.life / slot.max));
          size.array[i] = Math.max(0, slot.size);
        });
        position.needsUpdate = true;
        tone.needsUpdate = true;
        size.needsUpdate = true;
      },
      dispose() {
        geometry.dispose();
        material.dispose();
      },
    };
  }

  const smoke = particles(520, THREE.NormalBlending, 5);
  const glow = particles(620, THREE.AdditiveBlending, 6);

  // Debris: little flat-shaded rocks, thrown and fading out.
  const CHUNKS = 160;
  const chunkMaterial = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
  const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), chunkMaterial, CHUNKS);
  chunks.frustumCulled = false;
  chunks.castShadow = false;
  root.add(chunks);
  const pieces = Array.from({ length: CHUNKS }, () => ({ life: 0 }));
  const dummy = new THREE.Object3D();
  let chunkCursor = 0;
  chunks.setColorAt(0, new THREE.Color());
  chunks.instanceColor.needsUpdate = true;

  function throwChunk(x, y, vx, vy, size, hex) {
    const piece = pieces[chunkCursor];
    const index = chunkCursor;
    chunkCursor = (chunkCursor + 1) % CHUNKS;
    Object.assign(piece, {
      x, y, z: between(14, 40), vx, vy, vz: between(-60, 60), size, life: between(1.2, 2.2), max: 2, spin: between(-9, 9), rx: Math.random() * 6, ry: Math.random() * 6,
    });
    piece.max = piece.life;
    chunks.setColorAt(index, new THREE.Color(hex));
    chunks.instanceColor.needsUpdate = true;
  }

  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const rings = Array.from({ length: 10 }, () => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), ringMaterial.clone());
    mesh.visible = false;
    mesh.renderOrder = 7;
    root.add(mesh);
    return { mesh, life: 0, max: 1, from: 1, to: 2 };
  });
  let ringCursor = 0;
  function ring(x, y, z, from, to, life, hex, flat = false) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    Object.assign(r, { life, max: life, from, to, flat });
    r.mesh.position.set(x, y, z);
    r.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    r.mesh.material.color.set(hex);
    r.mesh.visible = true;
  }

  const flashes = [0, 1].map(() => {
    const light = new THREE.PointLight(0xffa860, 0, 520, 1.6);
    root.add(light);
    return { light, life: 0, power: 0 };
  });
  let flashCursor = 0;
  function flash(x, y, power) {
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % flashes.length;
    f.life = 0.3;
    f.power = power;
    f.light.position.set(x, y, 50);
  }

  const tracer = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, depthWrite: false }));
  tracer.visible = false;
  tracer.renderOrder = 7;
  root.add(tracer);
  let tracerLife = 0;

  function explosion(x, y, radius) {
    const k = radius / 56;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = between(30, 150) * k;
      glow.emit({
        x: x + Math.cos(a) * between(0, 14) * k, y: y + Math.sin(a) * between(0, 14) * k, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 20,
        life: between(0.3, 0.6), size: between(36, 78) * k, grow: 60 * k, drag: 3.4, color: pick([0xffe08a, 0xffb347, 0xff7a30, 0xfff1c0]), alpha: 0.95,
      });
    }
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = between(10, 90) * k;
      smoke.emit({
        x: x + Math.cos(a) * between(0, 18) * k, y: y + Math.sin(a) * between(0, 16) * k, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 30 * k, z: 28 + Math.random() * 6,
        life: between(1.1, 2.3), size: between(28, 54) * k, grow: between(30, 55) * k, drag: 1.6, gravity: -18, color: pick([0x3a3633, 0x56504b, 0x6c6560, 0x2b2927]), alpha: between(0.55, 0.8),
      });
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = between(160, 460) * Math.sqrt(k);
      glow.emit({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 60, life: between(0.4, 1), size: between(3.5, 7), gravity: 640, drag: 0.5, color: pick([0xffe9a0, 0xffc060, 0xff8a40]), alpha: 1,
      });
    }
    const count = Math.round(14 * k);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = between(120, 360) * Math.sqrt(k);
      const colors = [palette.dirt, palette.dirtDeep, palette.stone, palette.grass];
      throwChunk(x, y, Math.cos(a) * speed, Math.sin(a) * speed + 120, between(2.2, 5.4) * Math.sqrt(k), pick(colors));
    }
    ring(x, y, 30, radius * 0.25, radius * 1.5, 0.45, 0xfff0c0);
    flash(x, y, 90 * k);
  }

  function splash(x, y, size) {
    for (let i = 0; i < 28; i++) {
      const spread = between(-1, 1);
      smoke.emit({
        x: x + spread * 8, y, z: between(30, 60), vx: spread * 80 * size, vy: between(140, 320) * size, life: between(0.7, 1.2), size: between(5, 11) * size,
        gravity: 620, drag: 0.4, color: pick([0xeaffff, 0xbfe9f5, 0x8fd4ec]), alpha: 0.95,
      });
    }
    for (let i = 0; i < 12; i++) {
      smoke.emit({ x: x + between(-14, 14), y: y + 2, z: 40, vx: between(-30, 30), vy: between(20, 70), life: between(0.8, 1.4), size: between(16, 28) * size, grow: 26, gravity: -6, color: 0xf2fdff, alpha: 0.6 });
    }
    ring(x, y + 1, 40, 4, 34 * size, 0.9, 0xeaffff, true);
  }

  function puff(x, y, hex, count = 8, spread = 40) {
    for (let i = 0; i < count; i++) {
      smoke.emit({ x, y, vx: between(-spread, spread), vy: between(0, spread * 1.4), life: between(0.5, 1.0), size: between(8, 16), grow: 14, gravity: -10, color: hex, alpha: 0.7 });
    }
  }

  function sparkle(x, y, hex) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      glow.emit({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 + 30, life: 0.7, size: 7, drag: 2.2, color: hex, alpha: 1 });
    }
    ring(x, y, 30, 6, 40, 0.5, hex);
  }

  const api = {
    floaters,
    setScale(heightPx, fov) {
      scale.value = heightPx / (2 * Math.tan((fov * Math.PI) / 360));
    },
    setTheme(next) { palette = next.terrain; },
    handle(event, match) {
      switch (event.type) {
        case 'explosion': explosion(event.x, -event.y, event.radius); break;
        case 'splash': splash(event.x, -event.y, event.size ?? 1); break;
        case 'fire': {
          const w = match?.worms[event.worm];
          if (w) for (let i = 0; i < 6; i++) glow.emit({ x: w.x + w.facing * 16, y: -w.y + 6, vx: between(-40, 40) + w.facing * 60, vy: between(-20, 50), life: 0.25, size: 12, drag: 3, color: 0xffd78a, alpha: 0.9 });
          break;
        }
        case 'shotgun': {
          const dx = event.x - event.startX;
          const dy = -(event.y - event.startY);
          const length = Math.hypot(dx, dy);
          tracer.position.set((event.startX + event.x) / 2, -(event.startY + event.y) / 2, 14);
          tracer.scale.set(Math.max(1, length), 1.3, 1.3);
          tracer.rotation.z = Math.atan2(dy, dx);
          tracer.visible = true;
          tracerLife = 0.09;
          puff(event.startX, -event.startY, 0xfff0c0, 5, 30);
          for (let i = 0; i < 8; i++) glow.emit({ x: event.x, y: -event.y, vx: between(-90, 90), vy: between(0, 120), life: 0.35, size: 4, gravity: 500, color: 0xffe9a0 });
          break;
        }
        case 'death': {
          if (event.cause !== 'water' && event.cause !== 'edge') puff(event.x, -event.y, 0xe8e4f0, 14, 60);
          break;
        }
        case 'damage': floaters.push({ x: event.x, y: -event.y, text: `-${event.amount}`, color: '#ffe28a', age: 0, life: 1.3 }); break;
        case 'crate': {
          sparkle(event.x, -event.y, event.kind === 'health' ? 0xff8a8a : 0x8ac8ff);
          floaters.push({ x: event.x, y: -event.y, text: event.kind === 'health' ? `+${event.amount}` : `+${event.amount} ${event.weapon}`, color: event.kind === 'health' ? '#9dffb1' : '#9fd4ff', age: 0, life: 1.6 });
          break;
        }
        case 'punch': puff(event.x, -event.y, 0xffffff, 6, 50); break;
        case 'drill': {
          for (let i = 0; i < 26; i++) {
            const d = Math.random() * event.length;
            throwChunk(event.x + event.dx * d, -(event.y + event.dy * d), between(-80, 80), between(20, 140), between(1.8, 3.6), pick([palette.dirt, palette.dirtDeep]));
            puff(event.x + event.dx * d, -(event.y + event.dy * d), 0x8c7355, 1, 25);
          }
          break;
        }
        case 'warp': {
          sparkle(event.from.x, -event.from.y, 0x8be9ff);
          sparkle(event.to.x, -event.to.y, 0x8be9ff);
          break;
        }
        case 'plank': puff(event.x, -event.y, 0xd9b17a, 8, 30); break;
        case 'burst': {
          for (let i = 0; i < 10; i++) glow.emit({ x: event.x, y: -event.y, vx: between(-120, 120), vy: between(20, 160), life: 0.4, size: 10, drag: 3, color: 0xffd078, alpha: 0.9 });
          break;
        }
        case 'bounce': puff(event.x, -event.y, 0xb8ae9c, 3, 20); break;
        default:
      }
    },
    update(dt, camera, match) {
      if (match) {
        for (const p of match.projectiles) {
          if (p.wait > 0) continue;
          if (p.type === 'rocket' || p.type === 'seeker') {
            glow.emit({ x: p.x - p.vx * 0.012, y: -p.y + p.vy * 0.012, vx: -p.vx * 0.05, vy: p.vy * 0.05, life: 0.2, size: 13, drag: 4, color: 0xffb040, alpha: 0.9 });
            smoke.emit({ x: p.x - p.vx * 0.02, y: -p.y + p.vy * 0.02, vx: between(-8, 8), vy: between(-4, 14), life: between(0.6, 1.1), size: 8, grow: 18, gravity: -8, color: 0xc9c5bf, alpha: 0.5 });
          } else if ((p.type === 'dynamite' || p.type === 'grenade' || p.type === 'cluster') && p.fuse !== null) {
            glow.emit({ x: p.x + (p.type === 'dynamite' ? 0 : 0), y: -p.y + 8, vx: between(-14, 14), vy: between(20, 60), life: 0.25, size: 5, drag: 2, color: 0xffcf6a, alpha: 1 });
          } else if (p.type === 'airbomb') smoke.emit({ x: p.x, y: -p.y + 6, life: 0.5, size: 6, grow: 8, color: 0xcfcac4, alpha: 0.35 });
        }
        for (const w of match.worms) {
          if (w.alive && w.state === 'tumble' && Math.random() < 0.3) puff(w.x, -w.y, 0xd8d2c8, 1, 14);
        }
      }
      smoke.update(dt);
      glow.update(dt);
      const gravity = 560;
      for (let i = 0; i < CHUNKS; i++) {
        const p = pieces[i];
        if (p.life <= 0) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          chunks.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.life -= dt;
        p.vy -= gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < -waterY() - 4) p.life = Math.min(p.life, 0.05);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx + p.spin * (p.max - p.life), p.ry + p.spin * 0.7 * (p.max - p.life), 0);
        dummy.scale.setScalar(p.size * Math.min(1, p.life * 3));
        dummy.updateMatrix();
        chunks.setMatrixAt(i, dummy.matrix);
      }
      chunks.instanceMatrix.needsUpdate = true;
      for (const r of rings) {
        if (r.life <= 0) {
          r.mesh.visible = false;
          continue;
        }
        r.life -= dt;
        const t = 1 - Math.max(0, r.life / r.max);
        const s = r.from + (r.to - r.from) * (1 - (1 - t) * (1 - t));
        r.mesh.scale.set(s, s, 1);
        r.mesh.material.opacity = (1 - t) * 0.55;
      }
      for (const f of flashes) {
        f.life = Math.max(0, f.life - dt);
        f.light.intensity = (f.life / 0.3) ** 2 * f.power * 300;
      }
      if (tracerLife > 0) {
        tracerLife -= dt;
        tracer.material.opacity = Math.max(0, tracerLife / 0.09);
        if (tracerLife <= 0) tracer.visible = false;
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].age += dt;
        if (floaters[i].age > floaters[i].life) floaters.splice(i, 1);
      }
    },
    dispose() {
      smoke.dispose();
      glow.dispose();
      chunks.geometry.dispose();
      chunkMaterial.dispose();
      rings.forEach(r => { r.mesh.geometry.dispose(); r.mesh.material.dispose(); });
      tracer.geometry.dispose();
      tracer.material.dispose();
      scene.remove(root);
    },
  };
  void TEAM_COLORS;
  return api;
}
