// Procedural models: the wormling, its tools and hats, projectiles, crates, barrels and graves.
import * as THREE from '#render/three';
import { merge } from '#render/shapes3d';

export const TEAM_COLORS = [
  { name: 'Coral', body: 0xf0705c, light: 0xff9d86, dark: 0xa8423a, shape: '●' },
  { name: 'Teal', body: 0x2fb9a8, light: 0x82e0cf, dark: 0x1d7a70, shape: '▲' },
  { name: 'Gold', body: 0xeeb02e, light: 0xffd36a, dark: 0xa87a10, shape: '■' },
  { name: 'Violet', body: 0x8a6be0, light: 0xc0a8ff, dark: 0x5a3fa8, shape: '◆' },
];

const BODY_HEIGHT = 23;
const BONES = [0, 7, 7, 6];

function wormGeometry(color) {
  const profile = [
    [0, 0], [3.6, 0.2], [6.2, 1.4], [7.5, 3.6], [7.7, 6.4], [7.2, 9.2], [6.8, 12], [7.2, 14.8], [8.4, 17.6],
    [8.9, 20.2], [8.1, 22.6], [5.8, 24.4], [2.8, 25.4], [0, 25.7],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 28);
  const position = geometry.attributes.position;
  const count = position.count;
  const colors = new Float32Array(count * 3);
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const base = new THREE.Color(color);
  const belly = base.clone().lerp(new THREE.Color(0xffffff), 0.42);
  const dark = base.clone().multiplyScalar(0.72);
  const tmp = new THREE.Color();
  const boneY = [0, 7, 14, 20];
  for (let i = 0; i < count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const facing = Math.max(0, Math.atan2(z, x) === 0 ? 1 : Math.cos(Math.atan2(z, x) - 0.35));
    const ring = Math.abs(Math.sin(y * 1.1)) > 0.93 ? 0.8 : 1;
    tmp.copy(base).lerp(belly, facing * 0.55).lerp(dark, Math.max(0, 1 - y / 6) * 0.45).multiplyScalar(ring);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    let k = 0;
    while (k < boneY.length - 2 && y > boneY[k + 1]) k++;
    const t = Math.min(1, Math.max(0, (y - boneY[k]) / (boneY[k + 1] - boneY[k])));
    indices[i * 4] = k;
    indices[i * 4 + 1] = k + 1;
    weights[i * 4] = 1 - t;
    weights[i * 4 + 1] = t;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return geometry;
}

export function createModels({ anisotropy = 4 } = {}) {
  void anisotropy;
  const sphere = new THREE.SphereGeometry(1, 20, 14);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 18);
  const cone = new THREE.ConeGeometry(1, 1, 16);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const torus = new THREE.TorusGeometry(1, 0.28, 8, 20, Math.PI);

  const skin = color => new THREE.MeshPhysicalMaterial({ vertexColors: true, color, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const gloss = (color, roughness = 0.42) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const matte = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
  const metal = (color, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.75 });

  const eyeWhite = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.8 });
  const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x1c1f2c, roughness: 0.2 });
  const browMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.7 });
  const mouthMaterial = new THREE.MeshStandardMaterial({ color: 0x5a1f2a, roughness: 0.6 });
  const bodyMaterials = new Map();
  const bodyFor = color => {
    if (!bodyMaterials.has(color)) bodyMaterials.set(color, skin(0xffffff));
    return bodyMaterials.get(color);
  };
  const geometries = new Map();
  const bodyGeometry = color => {
    if (!geometries.has(color)) geometries.set(color, wormGeometry(color));
    return geometries.get(color);
  };

  function mesh(geometry, material, { castShadow = true, receiveShadow = false } = {}) {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    return m;
  }

  // ---- hats ----------------------------------------------------------------------------------
  const HATS = {
    bandana(team) {
      const g = new THREE.Group();
      const band = mesh(new THREE.CylinderGeometry(8.4, 8.8, 3.6, 24, 1, true), gloss(team.dark, 0.6));
      band.material.side = THREE.DoubleSide;
      band.position.y = -2.2;
      g.add(band);
      const top = mesh(new THREE.SphereGeometry(8.3, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), gloss(team.body, 0.5));
      top.position.y = -2.4;
      top.scale.y = 0.55;
      g.add(top);
      const knot = mesh(sphere, gloss(team.dark, 0.6));
      knot.scale.set(2.2, 1.8, 1.4);
      knot.position.set(-8.6, -2.4, 0);
      g.add(knot);
      const tail = mesh(cone, gloss(team.dark, 0.6));
      tail.scale.set(1.5, 5, 1);
      tail.rotation.z = Math.PI / 2 + 0.5;
      tail.position.set(-11.4, -3.6, 0);
      g.add(tail);
      return g;
    },
  };

  // ---- tools in hand ----------------------------------------------------------------------------
  const darkMetal = metal(0x3b4650, 0.4);
  const olive = matte(0x5e7a3a, 0.55);
  const wood = matte(0x9a6234, 0.7);
  const red = gloss(0xd23a2a, 0.4);
  function launcher(scale = 1) {
    const g = new THREE.Group();
    const tube = mesh(cylinder, olive);
    tube.scale.set(2.6 * scale, 26 * scale, 2.6 * scale);
    tube.rotation.z = Math.PI / 2;
    tube.position.x = 9 * scale;
    g.add(tube);
    const flare = mesh(cylinder, darkMetal);
    flare.scale.set(3.6 * scale, 3 * scale, 3.6 * scale);
    flare.rotation.z = Math.PI / 2;
    flare.position.x = 22.5 * scale;
    g.add(flare);
    const bell = mesh(cone, darkMetal);
    bell.scale.set(3.8 * scale, 5 * scale, 3.8 * scale);
    bell.rotation.z = Math.PI / 2;
    bell.position.x = -4.6 * scale;
    g.add(bell);
    const sight = mesh(box, darkMetal);
    sight.scale.set(1.2, 2.6, 0.8);
    sight.position.set(12 * scale, 3.6 * scale, 0);
    g.add(sight);
    return g;
  }
  function shotgun() {
    const g = new THREE.Group();
    const barrel = mesh(cylinder, darkMetal);
    barrel.scale.set(1.5, 24, 1.5);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.x = 12;
    g.add(barrel);
    const barrel2 = barrel.clone();
    barrel2.position.set(12, 0, 2.2);
    g.add(barrel2);
    const stock = mesh(box, wood);
    stock.scale.set(10, 4.6, 3.6);
    stock.position.set(-3, -1.4, 1);
    stock.rotation.z = -0.18;
    g.add(stock);
    return g;
  }
  function grenadeHeld() {
    const g = new THREE.Group();
    const body = mesh(sphere, olive);
    body.scale.set(3.6, 4.4, 3.6);
    body.position.set(8, 1, 3);
    g.add(body);
    const cap = mesh(cylinder, darkMetal);
    cap.scale.set(1.3, 1.6, 1.3);
    cap.position.set(8, 5.4, 3);
    g.add(cap);
    return g;
  }
  const TOOLS = {
    rocket: () => launcher(1),
    seeker: () => {
      const g = launcher(0.8);
      const antenna = mesh(cylinder, darkMetal);
      antenna.scale.set(0.3, 9, 0.3);
      antenna.position.set(4, 7, 0);
      g.add(antenna);
      return g;
    },
    shotgun,
    grenade: grenadeHeld,
    cluster: grenadeHeld,
    dynamite: () => {
      const g = new THREE.Group();
      for (const [dz, dy] of [[-1.6, 0], [1.6, 0], [0, 2.8]]) {
        const stick = mesh(cylinder, red);
        stick.scale.set(1.5, 9, 1.5);
        stick.position.set(8, 1 + dy, 3 + dz);
        g.add(stick);
      }
      return g;
    },
    mine: () => {
      const g = new THREE.Group();
      const disc = mesh(cylinder, darkMetal);
      disc.scale.set(4.4, 1.4, 4.4);
      disc.position.set(8, 0, 3);
      g.add(disc);
      return g;
    },
    airstrike: () => {
      const g = new THREE.Group();
      const radio = mesh(box, darkMetal);
      radio.scale.set(6, 8, 3);
      radio.position.set(8, 1, 3);
      g.add(radio);
      const antenna = mesh(cylinder, darkMetal);
      antenna.scale.set(0.3, 10, 0.3);
      antenna.position.set(10, 8, 3);
      g.add(antenna);
      return g;
    },
    bison: () => {
      const g = new THREE.Group();
      const horn = mesh(cone, matte(0xe8dcc0, 0.5));
      horn.scale.set(2.4, 9, 2.4);
      horn.rotation.z = -Math.PI / 2 + 0.4;
      horn.position.set(8, 1, 3);
      g.add(horn);
      return g;
    },
    haymaker: () => {
      const g = new THREE.Group();
      const glove = mesh(sphere, red);
      glove.scale.set(4.6, 4.2, 4.2);
      glove.position.set(10, 0, 3);
      g.add(glove);
      return g;
    },
    drill: () => {
      const g = new THREE.Group();
      const bit = mesh(cone, metal(0xc8cdd4, 0.25));
      bit.scale.set(3.4, 14, 3.4);
      bit.rotation.z = -Math.PI / 2;
      bit.position.set(14, 0, 3);
      g.add(bit);
      const motor = mesh(cylinder, darkMetal);
      motor.scale.set(3.4, 9, 3.4);
      motor.rotation.z = Math.PI / 2;
      motor.position.set(4, 0, 3);
      g.add(motor);
      return g;
    },
    warp: () => {
      const g = new THREE.Group();
      const orb = mesh(sphere, new THREE.MeshStandardMaterial({ color: 0x8be9ff, emissive: 0x2a9bd6, emissiveIntensity: 1.4, roughness: 0.2 }));
      orb.scale.set(3.4, 3.4, 3.4);
      orb.position.set(9, 1, 3);
      g.add(orb);
      return g;
    },
    plank: () => {
      const g = new THREE.Group();
      const plank = mesh(box, wood);
      plank.scale.set(18, 2.2, 5);
      plank.position.set(9, 0, 3);
      g.add(plank);
      return g;
    },
  };

  // ---- the wormling -----------------------------------------------------------------------------
  function worm({ team, hat = 'bandana', scale = 1, seed = 1 }) {
    const root = new THREE.Group();
    const pivot = new THREE.Group();
    root.add(pivot);
    const bones = [];
    let parent = null;
    BONES.forEach((offset, i) => {
      const bone = new THREE.Bone();
      bone.position.y = offset;
      if (parent) parent.add(bone);
      bones.push(bone);
      parent = bone;
      void i;
    });
    const body = new THREE.SkinnedMesh(bodyGeometry(team.body), bodyFor(team.body));
    body.castShadow = true;
    body.receiveShadow = true;
    body.frustumCulled = false;
    body.add(bones[0]);
    body.bind(new THREE.Skeleton(bones));
    pivot.add(body);

    const head = new THREE.Group();
    head.position.set(0, 3.2, 0);
    bones[3].add(head);
    const face = new THREE.Group();
    face.rotation.y = -0.5;
    head.add(face);
    const eyes = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(7.1, 1.6, side * 3.3);
      const white = mesh(sphere, eyeWhite, { castShadow: false });
      white.scale.set(2.5, 3.1, 2.4);
      eye.add(white);
      const pupil = mesh(sphere, pupilMaterial, { castShadow: false });
      pupil.scale.set(1.0, 1.5, 1.2);
      pupil.position.set(1.9, 0, 0);
      eye.add(pupil);
      const shine = mesh(sphere, eyeWhite, { castShadow: false });
      shine.scale.set(0.5, 0.5, 0.5);
      shine.position.set(2.4, 0.9, 0.5);
      eye.add(shine);
      const brow = mesh(box, browMaterial, { castShadow: false });
      brow.scale.set(0.8, 0.8, 3.6);
      brow.position.set(0.8, 4.2, 0);
      eye.add(brow);
      face.add(eye);
      eyes.push({ group: eye, white, pupil, brow, side });
    }
    const smile = mesh(torus, mouthMaterial, { castShadow: false });
    smile.scale.set(2.6, 2.6, 2.6);
    smile.rotation.set(0, Math.PI / 2, Math.PI);
    smile.position.set(7.6, -2.2, 0);
    face.add(smile);
    const open = mesh(sphere, mouthMaterial, { castShadow: false });
    open.scale.set(1.2, 2.0, 1.7);
    open.position.set(7.9, -2.6, 0);
    face.add(open);

    const hatGroup = (HATS[hat] ?? HATS.bandana)(team);
    hatGroup.position.set(0, 3.6, 0);
    bones[3].add(hatGroup);

    const hand = new THREE.Group();
    hand.position.set(2.5, 12.5, 4.2);
    pivot.add(hand);
    let tool = null;
    let toolId = null;

    root.scale.setScalar(scale);
    const rand = (Math.sin(seed * 91.7) + 1) / 2;
    let blink = 1 + rand * 3;
    let spin = 0;

    const api = {
      root,
      setTool(id) {
        if (id === toolId) return;
        if (tool) hand.remove(tool);
        tool = id && TOOLS[id] ? TOOLS[id]() : null;
        toolId = id;
        if (tool) hand.add(tool);
      },
      // `s` is the simulation's wormling, `ctx` the frame context. Positions are set by the caller.
      update(s, ctx) {
        const t = ctx.time + rand * 20;
        const calm = ctx.calm;
        const walking = s.state === 'walk';
        const airborne = !s.grounded;
        const phase = s.walkPhase * 1.0;
        const aiming = ctx.aiming;
        const lean = aiming ? 0.2 : 0;
        const breath = calm ? 0 : Math.sin(t * 2.1) * 0.012;
        let squash = 1 + breath;
        let b1 = Math.sin(t * 1.3) * 0.03;
        let b2 = Math.sin(t * 1.3 - 0.6) * 0.04;
        let b3 = Math.sin(t * 1.3 - 1.2) * 0.04;
        let bob = 0;
        if (walking) {
          b1 = Math.sin(phase) * 0.17 - 0.1;
          b2 = Math.sin(phase - 0.9) * 0.2 - 0.06;
          b3 = Math.sin(phase - 1.8) * 0.17 - 0.04;
          bob = Math.abs(Math.sin(phase)) * 0.9;
        } else if (s.state === 'jump') {
          squash = 1.12;
          b1 = -0.14;
          b2 = -0.1;
          b3 = 0.1;
        } else if (s.state === 'fall') {
          squash = 1.08;
          b1 = Math.sin(t * 16) * 0.22;
          b2 = Math.sin(t * 16 - 1) * 0.28;
          b3 = Math.sin(t * 16 - 2) * 0.22;
        } else if (s.state === 'tumble') {
          spin -= Math.sign(s.vx || 1) * ctx.dt * 7;
          squash = 1.04;
        }
        if (s.state !== 'tumble') spin *= 0.85;
        bones[0].rotation.z = b1 + lean;
        bones[1].rotation.z = b2 + lean * 0.4;
        bones[2].rotation.z = b3;
        bones[3].rotation.z = aiming ? -ctx.aimTilt * 0.5 : b3 * 0.5;
        pivot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
        pivot.position.y = bob - 8.6;
        pivot.rotation.z = spin;
        if (airborne && s.state === 'tumble') pivot.position.y = 3;
        // face
        const hurt = s.hurt > 0;
        blink -= ctx.dt;
        if (blink < -0.12) blink = 2.4 + rand * 2.6;
        const lid = blink < 0 ? 0.12 : 1;
        for (const eye of eyes) {
          eye.white.scale.y = 3.1 * lid * (hurt ? 1.18 : 1);
          eye.pupil.scale.y = 1.5 * lid;
          eye.pupil.position.y = aiming ? ctx.aimTilt * 1.4 : 0;
          const angry = aiming ? 0.45 : hurt ? -0.5 : 0.12;
          eye.brow.rotation.x = eye.side * angry;
          eye.brow.position.y = hurt ? 5 : 4.2;
        }
        smile.visible = !hurt && s.mood !== 'scared';
        open.visible = hurt || s.mood === 'scared';
        open.scale.y = hurt ? 2.4 : 1.6;
        hatGroup.rotation.z = -bones[3].rotation.z * 0.3;
        // tool pose: rotate about the shoulder by the aim angle
        if (tool) {
          hand.rotation.z = ctx.aimAngle;
          tool.visible = aiming || ctx.showTool;
        }
        body.material.emissive?.setHex(hurt ? 0x661a14 : 0x000000);
        return api;
      },
      dispose() {
        root.traverse(o => {
          if (o.isMesh && o.material !== body.material) o.geometry !== sphere && o.geometry?.dispose?.();
        });
      },
    };
    return api;
  }

  // ---- projectiles and props ----------------------------------------------------------------------
  function projectile(type) {
    const g = new THREE.Group();
    const add = (object, x = 0, y = 0, z = 0) => {
      object.position.set(x, y, z);
      g.add(object);
      return object;
    };
    switch (type) {
      case 'rocket':
      case 'seeker': {
        const bodyColor = type === 'rocket' ? 0xd9e0e6 : 0xf0c040;
        const body = mesh(cylinder, gloss(bodyColor, 0.3));
        body.scale.set(2.2, 12, 2.2);
        body.rotation.z = Math.PI / 2;
        add(body);
        const nose = mesh(cone, gloss(0xd0392b, 0.35));
        nose.scale.set(2.2, 5, 2.2);
        nose.rotation.z = -Math.PI / 2;
        add(nose, 8.5);
        for (let i = 0; i < 3; i++) {
          const fin = mesh(box, gloss(0xd0392b, 0.4));
          fin.scale.set(4, 0.5, 3);
          fin.rotation.x = (i * Math.PI * 2) / 3;
          add(fin, -5);
        }
        break;
      }
      case 'grenade':
      case 'cluster':
      case 'bomblet': {
        const size = type === 'bomblet' ? 2.6 : type === 'cluster' ? 4.6 : 4;
        const bodyMesh = mesh(sphere, type === 'cluster' ? gloss(0xe0a020, 0.4) : olive);
        bodyMesh.scale.set(size, size * 1.1, size);
        add(bodyMesh);
        const cap = mesh(cylinder, darkMetal);
        cap.scale.set(size * 0.3, size * 0.4, size * 0.3);
        add(cap, 0, size * 1.05);
        break;
      }
      case 'dynamite': {
        for (const [x, z] of [[-1.7, 0], [1.7, 0], [0, 1.8]]) {
          const stick = mesh(cylinder, red);
          stick.scale.set(1.6, 10, 1.6);
          add(stick, x, 0, z);
        }
        const band = mesh(cylinder, matte(0xf0e0b0, 0.7));
        band.scale.set(3.6, 1.2, 3.2);
        add(band);
        const fuse = mesh(cylinder, matte(0x333333, 0.8));
        fuse.scale.set(0.3, 4, 0.3);
        add(fuse, 0, 7);
        break;
      }
      case 'mine': {
        const disc = mesh(cylinder, darkMetal);
        disc.scale.set(5.2, 1.8, 5.2);
        add(disc);
        const dome = mesh(sphere, metal(0x6a7580, 0.3));
        dome.scale.set(3, 1.6, 3);
        add(dome, 0, 1);
        const light = mesh(sphere, new THREE.MeshBasicMaterial({ color: 0xff3b2e }), { castShadow: false });
        light.scale.set(0.9, 0.9, 0.9);
        light.name = 'light';
        add(light, 0, 2.6);
        break;
      }
      case 'airbomb': {
        const body = mesh(sphere, darkMetal);
        body.scale.set(3.2, 5.6, 3.2);
        add(body);
        const fin = mesh(box, darkMetal);
        fin.scale.set(5, 0.5, 0.5);
        add(fin, 0, 6);
        const fin2 = fin.clone();
        fin2.rotation.y = Math.PI / 2;
        add(fin2, 0, 6);
        break;
      }
      case 'bison': {
        const fur = matte(0x5a3b28, 0.85);
        const torsoMesh = mesh(sphere, fur);
        torsoMesh.scale.set(9, 6.5, 5.5);
        add(torsoMesh, -1, 2);
        const hump = mesh(sphere, fur);
        hump.scale.set(5.5, 5.5, 5);
        add(hump, 2, 6);
        const headMesh = mesh(sphere, matte(0x3e281b, 0.85));
        headMesh.scale.set(4.4, 4.6, 4);
        add(headMesh, 9, 0);
        for (const z of [-3, 3]) {
          const horn = mesh(cone, matte(0xeadfc6, 0.5));
          horn.scale.set(1, 3.4, 1);
          horn.rotation.z = -0.9;
          add(horn, 10, 4, z * 1.4);
        }
        for (const [x, z] of [[-5, -2.5], [-5, 2.5], [4, -2.5], [4, 2.5]]) {
          const leg = mesh(cylinder, fur);
          leg.name = 'leg';
          leg.scale.set(1.6, 6, 1.6);
          add(leg, x, -3.5, z);
        }
        const fuse = mesh(sphere, new THREE.MeshBasicMaterial({ color: 0xff9a1a }), { castShadow: false });
        fuse.name = 'light';
        fuse.scale.set(1.1, 1.1, 1.1);
        add(fuse, -9, 6);
        break;
      }
      default: {
        const ball = mesh(sphere, olive);
        ball.scale.set(3, 3, 3);
        add(ball);
      }
    }
    return g;
  }

  function crate(kind) {
    const g = new THREE.Group();
    const accent = kind === 'health' ? 0xe0413a : 0x3a78d8;
    const boxMesh = mesh(box, gloss(0xc9904e, 0.6));
    boxMesh.scale.set(15, 15, 15);
    g.add(boxMesh);
    for (const [sx, sy, px, py] of [[16, 3, 0, 0], [3, 16, 0, 0]]) {
      const strip = mesh(box, gloss(accent, 0.5));
      strip.scale.set(sx, sy, 16);
      strip.position.set(px, py, 0);
      g.add(strip);
    }
    const chute = new THREE.Group();
    chute.name = 'parachute';
    const dome = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0xf4efe0, roughness: 0.7, side: THREE.DoubleSide }), { castShadow: false });
    dome.scale.set(18, 13, 18);
    dome.position.y = 36;
    chute.add(dome);
    for (const x of [-15, 15]) {
      const line = mesh(cylinder, matte(0x888888, 0.9), { castShadow: false });
      const length = 30;
      line.scale.set(0.2, length, 0.2);
      line.position.set(x * 0.5, 22, 0);
      line.rotation.z = (x < 0 ? 1 : -1) * 0.34;
      chute.add(line);
    }
    g.add(chute);
    return g;
  }

  function barrel(skin = null) {
    const g = new THREE.Group();
    const color = skin === 'ice' ? 0x8ad6f0 : 0xd8402a;
    const bodyMesh = mesh(new THREE.CylinderGeometry(8.2, 8.2, 17, 20), gloss(color, 0.45));
    g.add(bodyMesh);
    for (const y of [-5, 5]) {
      const band = mesh(new THREE.CylinderGeometry(8.5, 8.5, 1.6, 20), metal(0x2d3138, 0.5));
      band.position.y = y;
      g.add(band);
    }
    const sign = mesh(box, new THREE.MeshBasicMaterial({ color: 0xffe14a }), { castShadow: false });
    sign.scale.set(5, 5, 0.3);
    sign.position.set(0, 0, 8.3);
    sign.rotation.z = Math.PI / 4;
    g.add(sign);
    return g;
  }

  function grave(team) {
    const g = new THREE.Group();
    const stone = matte(0xb9bcc4, 0.85);
    const slab = mesh(box, stone);
    slab.scale.set(9, 10, 3.4);
    slab.position.y = 5;
    g.add(slab);
    const top = mesh(cylinder, stone);
    top.scale.set(4.5, 3.4, 4.5);
    top.rotation.x = Math.PI / 2;
    top.position.set(0, 10, 0);
    g.add(top);
    const cross = mesh(box, new THREE.MeshStandardMaterial({ color: team.body, roughness: 0.6 }), { castShadow: false });
    cross.scale.set(1.2, 5, 0.6);
    cross.position.set(0, 6, 1.9);
    g.add(cross);
    const arm = cross.clone();
    arm.scale.set(4, 1.2, 0.6);
    arm.position.set(0, 7, 1.9);
    g.add(arm);
    const base = mesh(cylinder, matte(0x6d5a3c, 0.9));
    base.scale.set(7.4, 1.6, 4);
    base.position.y = 0.6;
    g.add(base);
    return g;
  }

  const pointer = (() => {
    const g = new THREE.Group();
    const arrow = mesh(cone, new THREE.MeshBasicMaterial({ color: 0xffffff }), { castShadow: false });
    arrow.scale.set(5, 9, 5);
    arrow.rotation.x = Math.PI;
    g.add(arrow);
    return g;
  })();

  return { worm, projectile, crate, barrel, grave, pointer, TOOLS: Object.keys(TOOLS), merge };
}
