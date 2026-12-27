import { canvasTexture } from './shapes3d.js?v=14';

const DEBRIS = {
  wood: { colors: [0xc98a45, 0x9a6230, 0xe0ac68], shape: [9, 2.6, 3], bounce: 0.35 },
  stone: { colors: [0x9ba3a8, 0x737b83, 0xc2c9ce], shape: [5, 4, 4.5], bounce: 0.2 },
  glass: { colors: [0xc8f6ff, 0x8fe3f7, 0xffffff], shape: [6, 4.4, 0.7], bounce: 0.3 },
  ice: { colors: [0xdff6ff, 0x9fdcff, 0xffffff, 0x6fc4f4], shape: [5, 6, 2.4], bounce: 0.3 },
  gold: { colors: [0xffc933, 0xffe07a, 0xe0921a, 0xffc933, 0xc8f6ff, 0xff3b5c, 0x35d07f], shape: [5, 5, 1.6], bounce: 0.5 },
};
const GEMS = [0xffc933, 0xffe07a, 0xc8f6ff, 0xff3b5c, 0x35d07f, 0x4c7dff, 0xb45cff];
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

  const smoke = particles(340, THREE.NormalBlending);
  const glow = particles(460, THREE.AdditiveBlending);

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
        if (abyss.life > 0) {
          // Loose treasure and rubble spiral into the black hole.
          const [dx, dy] = [abyss.x - piece.x, abyss.y - piece.y];
          const distance = Math.hypot(dx, dy) || 1;
          piece.vx += ((dx - dy * 0.5) / distance) * 2600 * step;
          piece.vy += ((dy + dx * 0.5) / distance) * 2600 * step + 900 * step;
          piece.life = distance < 46 ? 0 : Math.max(piece.life, 0.34);
        }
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

  // ---------- golden storm ----------
  const BOLT_POINTS = 15;
  const boltMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const bolts = Array.from({ length: 7 }, () => {
    const geometry = new THREE.BufferGeometry();
    // Two ribbons share one mesh: a wide golden glow and a thin white core.
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 4 * 3), 3));
    const colors = [];
    const index = [];
    [[0.75, 0.42, 0.05], [1, 0.97, 0.8]].forEach((tone, layer) => {
      for (let i = 0; i < BOLT_POINTS; i += 1) {
        colors.push(...tone, ...tone);
        const at = (layer * BOLT_POINTS + i) * 2;
        if (i) index.push(at - 2, at - 1, at, at - 1, at + 1, at);
      }
    });
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, boltMaterial.clone());
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 9;
    scene.add(mesh);
    return { mesh, life: 0 };
  });

  function bolt(x, y) {
    const slot = bolts.reduce((oldest, item) => (item.life < oldest.life ? item : oldest));
    const { position } = slot.mesh.geometry.attributes;
    const top = 300;
    const from = x + between(-90, 90);
    for (let i = 0; i < BOLT_POINTS; i += 1) {
      const t = i / (BOLT_POINTS - 1);
      const jag = t > 0 && t < 1 ? between(-24, 24) : 0;
      const px = from + (x - from) * t + jag;
      const py = top + (y - top) * t;
      [13, 3.4].forEach((width, layer) => {
        const at = (layer * BOLT_POINTS + i) * 2;
        const half = width * (1.15 - t * 0.4);
        position.setXYZ(at, px - half, py, 30 + layer);
        position.setXYZ(at + 1, px + half, py, 30 + layer);
      });
    }
    position.needsUpdate = true;
    slot.life = 0.42;
  }

  const beamShape = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
  const lasers = Array.from({ length: 6 }, () => {
    const group = new THREE.Group();
    [[15, 0xff3a1a, 0.55], [6, 0xffb03a, 0.8], [2.4, 0xffffff, 1]].forEach(([width, tone, opacity], layer) => [-5, 5].forEach(offset => {
      const beam = new THREE.Mesh(beamShape, new THREE.MeshBasicMaterial({ color: tone, transparent: true, opacity, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
      beam.scale.y = width;
      beam.position.set(0, offset, layer);
      beam.renderOrder = 9;
      group.add(beam);
    }));
    group.visible = false;
    scene.add(group);
    return { group, life: 0 };
  });
  let nextLaser = 0;

  // ---------- weapons ----------
  const funnelTexture = canvasTexture(THREE, 256, 256, (g, w, h) => {
    for (let i = 0; i < 150; i += 1) {
      const y = Math.random() * h;
      const length = 40 + Math.random() * 150;
      g.strokeStyle = `rgba(${pick(['255,255,255', '205,216,230', '150,164,186'])},${0.25 + Math.random() * 0.5})`;
      g.lineWidth = 2 + Math.random() * 7;
      const x = Math.random() * w;
      [x - w, x].forEach(start => { g.beginPath(); g.moveTo(start, y); g.lineTo(start + length, y - 14); g.stroke(); });
    }
  });
  funnelTexture.wrapS = THREE.RepeatWrapping;
  const weaponPool = (count, build) => Array.from({ length: count }, () => {
    const object = build();
    object.visible = false;
    scene.add(object);
    return object;
  });
  const coal = new THREE.MeshStandardMaterial({ color: 0x4a3a36, emissive: 0xc83208, emissiveIntensity: 0.3, flatShading: true, roughness: 0.95 });
  const flame = new THREE.MeshBasicMaterial({ color: 0xffd668, toneMapped: false, fog: false });
  const lump = new THREE.IcosahedronGeometry(1, 1);
  const weaponMeshes = {
    fire: weaponPool(12, () => new THREE.Mesh(lump, flame)),
    bolt: weaponPool(12, () => new THREE.Mesh(lump, new THREE.MeshBasicMaterial({ color: 0xffb0e8, toneMapped: false, fog: false }))),
    meteor: weaponPool(8, () => {
      const rock = new THREE.Group();
      rock.add(new THREE.Mesh(lump, coal));
      // Glowing cracks: small embers half sunk into the rock.
      [[0.7, 0.5, 0.5], [-0.6, 0.65, 0.45], [0.2, -0.75, 0.6], [-0.75, -0.3, -0.55], [0.5, 0.2, -0.85], [0, 0.95, -0.3]].forEach(at => {
        const ember = new THREE.Mesh(lump, flame);
        ember.position.set(...at);
        ember.scale.setScalar(0.26);
        rock.add(ember);
      });
      return rock;
    }),
    tornado: weaponPool(3, () => {
      const funnel = new THREE.Group();
      [[1, 0.95], [0.66, 0.8]].forEach(([width, opacity]) => {
        const map = funnelTexture.clone();
        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(92 * width, 13 * width, 300, 30, 8, true),
          new THREE.MeshBasicMaterial({ map, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false }),
        );
        cone.position.y = 150;
        cone.renderOrder = 4;
        funnel.add(cone);
      });
      return funnel;
    }),
  };

  function drawWeapons(shots, step) {
    const used = { fire: 0, bolt: 0, meteor: 0, tornado: 0 };
    shots.forEach(({ kind, x, y, age, life }) => {
      const object = weaponMeshes[kind] && weaponMeshes[kind][used[kind]];
      if (!object) return;
      used[kind] += 1;
      object.position.set(x, y, kind === 'tornado' ? 6 : 26);
      if (kind === 'tornado') {
        const fade = Math.max(0.01, Math.min(1, age / 300, (life - age) / 350));
        object.scale.set(fade, 0.4 + fade * 0.6, fade);
        object.rotation.z = Math.sin(age * 0.004) * 0.09;
        object.children.forEach((cone, i) => { cone.material.map.offset.x = -age * (i ? 0.0031 : 0.0021); });
        if (step) smoke.emit({ x: x + between(-34, 34), y: y + between(2, 16), z: 30, vx: between(-130, 130), vy: between(20, 110), size: between(14, 26), grow: 34, life: between(0.3, 0.7), alpha: 0.5, color: pick([0xe6dcc6, 0xcfd6e0]) });
        return;
      }
      const large = kind === 'meteor';
      object.scale.setScalar(large ? 21 : 9.5);
      object.rotation.set(age * 0.009, age * 0.012, 0);
      if (!step) return;
      for (let i = 0; i < 3; i += 1) {
        glow.emit({ x: x + between(-7, 7), y: y + between(-7, 7), z: 22, vx: between(-30, 30), vy: between(-10, 50), size: large ? between(30, 54) : between(18, 32), grow: -50, life: between(0.16, 0.34), alpha: 0.85, color: pick(kind === 'bolt' ? [0xff2f6a, 0xb030ff, 0xff7ae0] : [0xff7a1f, 0xffb52e, 0xff4a1a]) });
      }
      if (large) smoke.emit({ x, y, z: 8, vx: between(-20, 20), vy: between(10, 50), size: 24, grow: 44, life: 0.6, alpha: 0.5, color: 0x4a4240 });
    });
    Object.entries(weaponMeshes).forEach(([kind, pool]) => pool.forEach((object, i) => { object.visible = i < used[kind]; }));
  }

  const gemShape = new THREE.OctahedronGeometry(1, 1);
  const falling = Array.from({ length: 6 }, (_, i) => {
    const mesh = new THREE.Mesh(gemShape, new THREE.MeshStandardMaterial({ color: [0xc8f6ff, 0xff2f55, 0xc8f6ff, 0x22c46f, 0xc8f6ff, 0x3f6dff][i], flatShading: true, roughness: 0.05, metalness: 0.3, envMapIntensity: 2.4, emissive: 0x334466 }));
    mesh.scale.set(17, 21, 17);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, life: 0, max: 1, x: 0, y: 0 };
  });
  let nextGem = 0;

  // Dims the scenery behind the playfield while the storm lasts.
  const duskFade = canvasTexture(THREE, 4, 256, (g, w, h) => {
    const fill = g.createLinearGradient(0, 0, 0, h);
    [[0, '#fff'], [0.52, '#fff'], [0.7, '#000'], [1, '#000']].forEach(([stop, tone]) => fill.addColorStop(stop, tone));
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
  });
  const dusk = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1100), new THREE.MeshBasicMaterial({ color: 0x0b0620, alphaMap: duskFade, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  dusk.position.z = -72;
  dusk.visible = false;
  scene.add(dusk);
  let duskLife = 0;

  // ---------- judgement day ----------
  const lightTexture = canvasTexture(THREE, 256, 256, (g, w, h) => {
    const fill = g.createLinearGradient(0, 0, w, 0);
    [[0, 0], [0.3, 0.22], [0.44, 0.85], [0.5, 1], [0.56, 0.85], [0.7, 0.22], [1, 0]].forEach(([stop, light]) => {
      const tone = Math.round(light * 255);
      fill.addColorStop(stop, `rgb(${tone},${Math.round(tone * (0.72 + light * 0.28))},${Math.round(tone * (0.25 + light * 0.65))})`);
    });
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    const foot = g.createLinearGradient(0, h * 0.88, 0, h);
    foot.addColorStop(0, 'rgba(0,0,0,0)');
    foot.addColorStop(1, '#000');
    g.fillStyle = foot;
    g.fillRect(0, h * 0.88, w, h * 0.12);
  });
  const column = () => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 620), new THREE.MeshBasicMaterial({ map: lightTexture, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    mesh.position.set(0, ground + 288, 28);
    mesh.visible = false;
    mesh.renderOrder = 7;
    scene.add(mesh);
    return { mesh, life: 0, max: 1, from: 0, to: 0, width: 100 };
  };
  const pillar = column();
  const beam = column();
  const ghost = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  ghost.position.set(-60, 60, -70);
  ghost.visible = false;
  scene.add(ghost);
  const GHOST_TIME = 2.9;
  let ghostLife = 0;
  const dawn = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1100), new THREE.MeshBasicMaterial({ color: 0xffb640, alphaMap: duskFade, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  dawn.position.z = -71;
  dawn.visible = false;
  scene.add(dawn);
  let dawnLife = 0;

  // ---------- big bang ----------
  const cosmosTexture = canvasTexture(THREE, 1024, 626, (g, w, h) => {
    g.fillStyle = '#05030f';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i += 1) {
      const [x, y, reach] = [Math.random() * w, Math.random() * h * 0.75, 60 + Math.random() * 170];
      const fill = g.createRadialGradient(x, y, 0, x, y, reach);
      fill.addColorStop(0, `rgba(${pick(['120,60,220', '220,70,170', '50,110,230', '40,170,200'])},.24)`);
      fill.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fill;
      g.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    }
    for (let i = 0; i < 900; i += 1) {
      g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`;
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, Math.random() < 0.06 ? 1.5 : 0.7, 0, Math.PI * 2);
      g.fill();
    }
  });
  const cosmos = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1100), new THREE.MeshBasicMaterial({ map: cosmosTexture, alphaMap: duskFade, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  cosmos.position.z = -71.5;
  cosmos.visible = false;
  scene.add(cosmos);
  let cosmosGlow = 0;

  const swirl = canvasTexture(THREE, 512, 512, (g, w) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2);
    for (let i = 0; i < 420; i += 1) {
      const reach = 84 + Math.random() ** 1.5 * 166;
      const heat = 1 - (reach - 84) / 166;
      const from = Math.random() * Math.PI * 2;
      g.strokeStyle = heat > 0.66 ? `rgba(255,244,214,${0.2 + heat * 0.4})` : heat > 0.33 ? `rgba(255,160,60,${0.12 + heat * 0.4})` : `rgba(190,80,255,${0.08 + heat * 0.5})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      g.arc(0, 0, reach, from, from + 0.4 + Math.random() * 1.4);
      g.stroke();
    }
  });
  const hole = new THREE.Group();
  const horizon = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false }));
  const light = options => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false, ...options });
  const tilt = new THREE.Group();
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2), light({ map: swirl }));
  const lens = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.16, 64), light({ color: 0xffe6b0 }));
  tilt.rotation.x = -1.2;
  tilt.add(disk);
  hole.rotation.z = 0.18;
  hole.add(horizon, tilt, lens);
  hole.visible = false;
  scene.add(hole);
  const abyss = { life: 0, max: 1, x: 0, y: 0, small: false };

  function updateHole(step) {
    abyss.life = Math.max(0, abyss.life - step);
    hole.visible = abyss.life > 0;
    cosmosGlow += ((hole.visible && !abyss.small ? 1 : 0) - cosmosGlow) * (1 - Math.exp(-step * (hole.visible ? 2.4 : 5)));
    cosmos.visible = cosmosGlow > 0.01;
    cosmos.material.opacity = cosmosGlow * 0.96;
    if (!hole.visible) return;
    const age = abyss.max - abyss.life;
    hole.position.set(abyss.x, abyss.y, -40);
    hole.scale.setScalar(Math.max(0.01, (34 + age * 24) * Math.min(1, age * 4, abyss.life * 7)));
    disk.rotation.z -= step * 5;
    for (let i = 0; i < 7; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const reach = between(170, 430);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      glow.emit({
        x: abyss.x + cos * reach, y: abyss.y + sin * reach, z: -20, vx: (-cos - sin * 0.6) * reach * 1.9, vy: (-sin + cos * 0.6) * reach * 1.9,
        size: between(5, 13), grow: -12, life: 0.55, drag: 0, color: pick([0xffe0a0, 0xd08aff, 0x8ad8ff, 0xffffff]),
      });
    }
  }

  const titleTextures = new Map();
  const title = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  title.position.set(0, 165, 80);
  title.renderOrder = 11;
  title.visible = false;
  scene.add(title);
  const TITLE_TIME = 1.7;
  let titleLife = 0;
  let titleStill = false;

  function shineColumn(item, step) {
    item.life -= step;
    item.mesh.visible = item.life > 0;
    if (!item.mesh.visible) return;
    const progress = 1 - item.life / item.max;
    const x = item.from + (item.to - item.from) * progress;
    item.mesh.position.x = x;
    item.mesh.scale.x = item.width * Math.min(1, progress * 8, item.life * 9);
    for (let i = 0; i < 3; i += 1) glow.emit({ x: x + between(-24, 24), y: ground + between(0, 40), z: 32, vx: between(-120, 120), vy: between(60, 380), drag: 1.5, size: between(6, 15), life: between(0.3, 0.8), color: pick([0xffffff, 0xffe07a, 0xffc933]) });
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
    // Gold dust all the time, and coins and gems behind it in flight.
    sparkle(x, y, flying) {
      if (flying) {
        for (let i = 0; i < 3; i += 1) glow.emit({ x: x + between(-14, 6), y: y + between(-12, 12), z: 4, vx: between(-40, 0), vy: between(-24, 24), gravity: 60, size: between(5, 13), grow: -8, life: between(0.5, 1.1), color: pick(GEMS) });
        if (Math.random() < 0.35) throwChunk(x, y, between(-6, 10), pick([0xffc933, 0xffe07a, 0xffc933, ...GEMS]), [3.6, 3.6, 0.9], 0.5, 55);
      }
      if (Math.random() < 0.6) glow.emit({ x: x + between(-24, 20), y: y + between(-20, 26), z: 24, vy: between(-12, 12), size: between(4, 11), grow: -8, life: between(0.25, 0.6), color: pick(GEMS) });
    },
    storm() {
      duskLife = 2.7;
      ghostLife = GHOST_TIME;
    },
    openVoid(x, y, time, small = false) { Object.assign(abyss, { x, y, small, life: time, max: time }); },
    inVoid: () => abyss.life > 0,
    title(text, still) {
      if (!titleTextures.has(text)) {
        titleTextures.set(text, canvasTexture(THREE, 1024, 192, (g, w, h) => {
          g.font = '900 112px system-ui, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.lineJoin = 'round';
          g.lineWidth = 26;
          g.strokeStyle = '#2a0f4a';
          g.strokeText(text, w / 2, h / 2);
          const fill = g.createLinearGradient(0, 30, 0, h - 30);
          [[0, '#ffffff'], [0.45, '#ffe27a'], [0.55, '#ffb52e'], [1, '#ff8ae0']].forEach(([stop, tone]) => fill.addColorStop(stop, tone));
          g.fillStyle = fill;
          g.fillText(text, w / 2, h / 2);
        }));
      }
      title.material.map = titleTextures.get(text);
      title.material.needsUpdate = true;
      titleLife = TITLE_TIME;
      titleStill = still;
    },
    setGhost(texture) {
      ghost.material.map = texture;
      ghost.material.needsUpdate = true;
    },
    ascend(x) { Object.assign(pillar, { life: 0.9, max: 0.9, from: x, to: x, width: 210 }); },
    sweep(from, to, time) { Object.assign(beam, { life: time, max: time, from, to, width: 260 }); },
    nova(x, y, calm) {
      for (let i = 0; i < 90; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = between(120, 760);
        glow.emit({ x, y, z: 30, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 1.6, size: between(8, 26), grow: -6, life: between(0.6, 1.5), color: pick([0xffffff, 0xffe07a, 0xffc933, ...GEMS]) });
      }
      for (let i = 0; i < 50; i += 1) throwChunk(x + between(-60, 60), y + between(-40, 40), between(0, 26), pick(GEMS), [4.6, 5.2, 3], 0.55, 420);
      ring(x, y, 620, 0xffd84a, 1);
      ring(x, y, 430, 0xffffff, 0.75);
      ring(x, y, 260, 0xffe9a0, 0.5);
      if (!calm) dawnLife = 1.6;
    },
    gild(x, y) {
      for (let i = 0; i < 5; i += 1) glow.emit({ x: x + between(-24, 24), y: y + between(-24, 24), z: 28, vy: between(10, 60), size: between(6, 15), grow: -8, life: between(0.3, 0.7), color: pick([0xffd84a, 0xffe9a0, 0xffb52e]) });
    },
    strike(x, y) {
      bolt(x, y);
      for (let i = 0; i < 14; i += 1) glow.emit({ x, y, z: 30, vx: between(-190, 190), vy: between(-40, 230), gravity: 260, drag: 1.5, size: between(5, 12), life: between(0.3, 0.8), color: pick([0xffe26a, 0xffffff, 0xffb52e]) });
      ring(x, y, 72, 0xffe07a, 0.4);
    },
    weapons: drawWeapons,
    frost(x, y, angle) {
      for (let i = 0; i < 12; i += 1) {
        const turn = angle + between(-0.34, 0.34);
        const speed = between(330, 640);
        smoke.emit({ x, y, z: 34, vx: Math.cos(turn) * speed, vy: Math.sin(turn) * speed, drag: 0.8, size: between(9, 16), grow: 70, life: between(0.35, 0.6), alpha: 0.75, color: pick([0xffffff, 0xc4ecff, 0x86d2ff]) });
      }
    },
    laser(x, y, endX, endY, hitX, hitY) {
      const slot = lasers[nextLaser];
      nextLaser = (nextLaser + 1) % lasers.length;
      slot.life = 0.14;
      slot.group.position.set(x, y, 40);
      slot.group.rotation.z = Math.atan2(endY - y, endX - x);
      slot.group.scale.x = Math.hypot(endX - x, endY - y);
      for (let i = 0; i < 12; i += 1) glow.emit({ x: hitX, y: hitY, z: 34, vx: between(-210, 210), vy: between(-120, 260), gravity: 300, drag: 1.5, size: between(5, 13), life: between(0.2, 0.55), color: pick([0xff5a2a, 0xffc04a, 0xffffff]) });
    },
    diamond(x, y, time) {
      const slot = falling[nextGem];
      nextGem = (nextGem + 1) % falling.length;
      Object.assign(slot, { x, y, life: time, max: time });
    },
    reveal(x, y) {
      for (let i = 0; i < 44; i += 1) {
        const angle = (i / 44) * Math.PI * 2;
        const speed = between(90, 240);
        glow.emit({ x, y, z: 26, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 3, size: between(6, 15), life: between(0.5, 1), color: pick(GEMS) });
      }
      for (let i = 0; i < 16; i += 1) throwChunk(x, y, between(0, 20), pick(GEMS), [4, 4, 1.2], 0.5, 150);
      ring(x, y, 78, 0xffd84a, 0.5);
      ring(x, y, 48, 0xffffff, 0.3);
    },
    treasure(x, y) {
      for (let i = 0; i < 70; i += 1) throwChunk(x + between(-12, 12), y + between(-8, 12), between(0, 24), pick(GEMS), [4.6, 5.6, 4.6], 0.55, 260);
      for (let i = 0; i < 60; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = between(60, 420);
        glow.emit({ x, y, z: 28, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 2, gravity: 90, size: between(6, 16), life: between(0.6, 1.3), color: pick(GEMS) });
      }
      ring(x, y, 170, 0xffd84a, 0.6);
      ring(x, y, 110, 0xc8f6ff, 0.45);
    },
    shatter(x, y, rotation, material, [width, height]) {
      const spec = DEBRIS[material];
      const icy = material === 'glass' || material === 'ice';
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
        const target = icy ? glow : smoke;
        target.emit({
          x: x + between(-width, width) * 0.35, y: y + between(-height, height) * 0.35, z: 20, vx: between(-50, 50), vy: between(0, 50),
          size: icy ? between(4, 10) : 24, grow: icy ? -6 : 34, life: between(0.4, 0.8), alpha: icy ? 0.9 : 0.4,
          color: icy ? 0xd6f8ff : material === 'stone' ? 0xc5cbd1 : 0xe0c49a,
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
      bolts.forEach(item => { item.life = 0; });
      lasers.forEach(item => { item.life = 0; });
      falling.forEach(item => { item.life = 0; });
      flashLife = 0;
      duskLife = 0;
      ghostLife = 0;
      dawnLife = 0;
      pillar.life = 0;
      beam.life = 0;
      abyss.life = 0;
      cosmosGlow = 0;
      titleLife = 0;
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
      bolts.forEach(item => {
        item.life -= step;
        item.mesh.visible = item.life > 0;
        item.mesh.material.opacity = Math.max(0, item.life / 0.42);
      });
      lasers.forEach(item => {
        item.life -= step;
        item.group.visible = item.life > 0;
        item.group.scale.y = Math.max(0.01, item.life / 0.14);
      });
      falling.forEach(item => {
        item.life -= step;
        item.mesh.visible = item.life > 0;
        if (!item.mesh.visible) return;
        const left = item.life / item.max;
        item.mesh.position.set(item.x - 150 * left, item.y + (330 - item.y) * left, 6);
        item.mesh.rotation.set(left * 5, left * 7, 0.3);
        glow.emit({ x: item.mesh.position.x, y: item.mesh.position.y, z: 0, size: 30, grow: -40, life: 0.4, alpha: 0.7, color: 0xbfeaff });
      });
      duskLife = Math.max(0, duskLife - step);
      dusk.visible = duskLife > 0;
      dusk.material.opacity = 0.62 * Math.min(1, duskLife * 2, (2.7 - duskLife) * 5);
      updateHole(step);
      titleLife = Math.max(0, titleLife - step);
      title.visible = titleLife > 0;
      const shown = TITLE_TIME - titleLife;
      const grow = titleStill ? 1 : Math.min(1, shown * 5) * (1 + Math.max(0, 0.3 - shown)) + shown * 0.05;
      title.scale.set(560 * grow, 105 * grow, 1);
      title.material.opacity = Math.min(1, titleLife * 3);
      shineColumn(pillar, step);
      shineColumn(beam, step);
      ghostLife = Math.max(0, ghostLife - step);
      ghost.visible = ghostLife > 0 && Boolean(ghost.material.map);
      const risen = GHOST_TIME - ghostLife;
      ghost.material.opacity = 0.8 * Math.min(1, risen * 1.6, ghostLife * 2.2);
      ghost.scale.setScalar(620 + risen * 45);
      dawnLife = Math.max(0, dawnLife - step);
      dawn.visible = dawnLife > 0;
      dawn.material.opacity = 0.3 * Math.min(1, dawnLife, (1.6 - dawnLife) * 4);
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
