// The 3D scene: camera, light, terrain, sea, wormlings, projectiles and props. It only reads the match.
import * as THREE from '#render/three';
import { FOV, createRig } from '#render/camera-rig';
import { createModels, TEAM_COLORS } from '#render/models3d';
import { createTerrainView } from '#render/terrain3d';
import { createWorld } from '#render/world3d';
import { DEFAULT_THEME, THEMES, themeFor } from '#render/themes3d';
import { createAmbient } from '#render/ambient3d';
import { canvasTexture } from '#render/shapes3d';
import { createEffects } from '#render/effects3d';
import { createScenery } from '#render/scenery3d';
import { drawLabels } from '#render/labels2d';
import { WEAPONS } from '#sim/weapons';
import { canPreview, previewShot } from '#sim/preview';

const QUALITY = [
  { ratio: 2, shadows: true }, { ratio: 1.5, shadows: true }, { ratio: 1, shadows: true },
  { ratio: 1, shadows: false }, { ratio: 0.75, shadows: false },
];

const lerp = (a, b, t) => a + (b - a) * t;
const css = n => `#${n.toString(16).padStart(6, '0')}`;

export function createView({ canvas, overlay, reducedMotion, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 60, 14000);
  const models = createModels({ anisotropy: renderer.capabilities.getMaxAnisotropy() });
  const overlayContext = overlay.getContext('2d');

  const actors = new Map();
  const bodies = new Map();
  let match = null;
  let rig = null;
  let world = null;
  let terrain = null;
  let effects = null;
  let scenery = null;
  let ambient = null;
  let theme = THEMES[DEFAULT_THEME];
  let quality = 0;
  let frames = 0;
  let frameTime = 0;
  let warmup = 60;
  let disposed = false;
  let time = 0;
  const size = { width: 0, height: 0, ratio: 1 };
  const director = { impact: null, impactAge: 99, lastProjectile: null };
  const labels = [];

  const crossTexture = canvasTexture(64, 64, (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.strokeStyle = '#161824';
    g.lineWidth = 9;
    g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.moveTo(-26, 0); g.lineTo(-10, 0); g.moveTo(10, 0); g.lineTo(26, 0); g.moveTo(0, -26); g.lineTo(0, -10); g.moveTo(0, 10); g.lineTo(0, 26); g.stroke();
    g.strokeStyle = '#ffe28a';
    g.lineWidth = 4.5;
    g.stroke();
  });
  const dotTexture = canvasTexture(32, 32, (g, w, h) => {
    const fill = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fill.addColorStop(0, 'rgba(255,255,255,1)');
    fill.addColorStop(0.7, 'rgba(255,255,255,0.95)');
    fill.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
  });
  const crosshair = new THREE.Sprite(new THREE.SpriteMaterial({ map: crossTexture, depthTest: false, transparent: true }));
  crosshair.scale.set(15, 15, 1);
  crosshair.renderOrder = 20;
  crosshair.visible = false;
  scene.add(crosshair);
  const dots = [];
  for (let i = 0; i < 14; i++) {
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, depthTest: false, transparent: true, color: 0xffffff }));
    dot.renderOrder = 19;
    dot.visible = false;
    scene.add(dot);
    dots.push(dot);
  }
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: crossTexture, depthTest: false, transparent: true, color: 0xff6a4a }));
  marker.scale.set(24, 24, 1);
  marker.renderOrder = 20;
  marker.visible = false;
  scene.add(marker);
  const cursor = new THREE.Sprite(new THREE.SpriteMaterial({ map: crossTexture, depthTest: false, transparent: true, color: 0xffffff, opacity: 0.85 }));
  cursor.scale.set(20, 20, 1);
  cursor.renderOrder = 20;
  cursor.visible = false;
  scene.add(cursor);
  const path = [];
  for (let i = 0; i < 48; i++) {
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, depthTest: false, transparent: true, color: 0xffffff, opacity: 0.7 }));
    dot.renderOrder = 18;
    dot.visible = false;
    dot.scale.setScalar(3.2);
    scene.add(dot);
    path.push(dot);
  }
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xe0a860, transparent: true, opacity: 0.55, depthTest: false }));
  plank.renderOrder = 17;
  plank.visible = false;
  scene.add(plank);
  const pointer = models.pointer;
  pointer.visible = false;
  scene.add(pointer);

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    size.width = box.width;
    size.height = box.height;
    size.ratio = Math.min(window.devicePixelRatio || 1, QUALITY[quality].ratio);
    renderer.setPixelRatio(size.ratio);
    renderer.setSize(box.width, box.height, false);
    overlay.width = Math.round(box.width * size.ratio);
    overlay.height = Math.round(box.height * size.ratio);
    camera.aspect = box.width / box.height;
    camera.updateProjectionMatrix();
    rig?.setAspect(camera.aspect);
    effects?.setScale(overlay.height, FOV);
    ambient?.setScale(overlay.height, FOV);
  }

  function setQuality(level) {
    quality = Math.max(0, Math.min(QUALITY.length - 1, level));
    world && (world.sun.castShadow = QUALITY[quality].shadows);
    terrain?.setShadows(QUALITY[quality].shadows);
    resize();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  const lost = event => {
    event.preventDefault();
    onLost?.(new Error('The 3D graphics context was lost'));
  };
  canvas.addEventListener('webglcontextlost', lost);

  function clearActors() {
    for (const actor of actors.values()) scene.remove(actor.model.root);
    for (const body of bodies.values()) scene.remove(body.object);
    actors.clear();
    bodies.clear();
  }

  function load(nextMatch, nextTheme = themeFor(nextMatch.config.theme)) {
    match = nextMatch;
    theme = nextTheme;
    clearActors();
    terrain?.dispose();
    world?.dispose();
    effects?.dispose();
    scenery?.dispose();
    ambient?.dispose();
    scene.remove(...scene.children.filter(c => c.userData.worldRoot));
    renderer.toneMappingExposure = theme.exposure;
    terrain = createTerrainView({ width: match.terrain.w, height: match.terrain.h, theme, anisotropy: renderer.capabilities.getMaxAnisotropy() });
    terrain.group.userData.worldRoot = true;
    terrain.setTheme(theme);
    scene.add(terrain.group);
    terrain.reset(match.terrain);
    world = createWorld({ scene, width: match.terrain.w, waterY: match.waterY, theme });
    scenery = createScenery({ scene, theme });
    scenery.build(match);
    ambient = createAmbient({ scene, theme });
    ambient.setScale(overlay.height || 1, FOV);
    effects = createEffects({ scene, theme, waterY: () => match.waterY });
    effects.setScale(overlay.height || 1, FOV);
    rig = createRig({ width: match.terrain.w, waterY: match.waterY, aspect: camera.aspect });
    match.worms.forEach(w => {
      const model = models.worm({ team: TEAM_COLORS[match.teams[w.team].color % TEAM_COLORS.length], hat: w.hat, scale: w.scale, seed: w.id + 3 });
      scene.add(model.root);
      actors.set(w.id, { model, lastState: null, tool: null });
    });
    director.impact = null;
    director.impactAge = 99;
    setQuality(quality);
    const first = match.worms[match.turn.worm] ?? match.worms[0];
    rig.look(first.x, -first.y + 12, 330, true);
    time = 0;
  }

  function ensureBody(kind, id, make) {
    let body = bodies.get(`${kind}${id}`);
    if (!body) {
      body = { object: make(), kind, seen: 0 };
      scene.add(body.object);
      bodies.set(`${kind}${id}`, body);
    }
    body.seen = frames;
    return body;
  }

  function directCamera(mode) {
    if (!match || mode === 'free') return;
    const t = match.turn;
    if (mode === 'overview' || t.phase === 'result') {
      rig.look(match.terrain.w / 2, -match.waterY * 0.55, 9999);
      return;
    }
    if (rig.holding) return;
    const worm = match.worms[t.worm];
    const lead = match.projectiles.find(p => p.wait <= 0 && p.type !== 'mine') ?? null;
    if (lead) {
      director.lastProjectile = lead;
      const speed = Math.hypot(lead.vx, lead.vy);
      rig.look(lead.x, -lead.y, 380 + Math.min(260, speed * 0.45));
    } else if (director.impact && director.impactAge < 1.5) {
      rig.look(director.impact.x, -director.impact.y, 360);
    } else if (worm) {
      rig.look(worm.x, -worm.y + 12, 330);
    }
  }

  function handleEvent(event) {
    if (event.type === 'explosion') {
      director.impact = { x: event.x, y: event.y };
      director.impactAge = 0;
      rig.kick(Math.min(1, event.radius / 90));
    }
    effects?.handle(event, match);
  }

  function updateWorms(alpha, dt, calm, ui) {
    const t = match.turn;
    for (const w of match.worms) {
      const actor = actors.get(w.id);
      const { model } = actor;
      model.root.visible = w.alive;
      if (!w.alive) continue;
      const x = lerp(w.px, w.x, alpha);
      const y = lerp(w.py, w.y, alpha);
      model.root.position.set(x, -y, 0);
      model.root.scale.x = Math.abs(model.root.scale.x) * (w.facing || 1);
      const active = w.id === t.worm && (t.phase === 'aiming' || t.phase === 'ready');
      const aiming = w.id === t.worm && t.phase === 'aiming';
      const tool = aiming || (w.id === t.worm && t.phase === 'action') ? t.weapon : null;
      model.setTool(tool);
      const aimAngle = (w.aim * Math.PI) / 180;
      model.update(w, { time, dt, calm, aiming: aiming && !!tool, aimAngle, aimTilt: Math.sin(aimAngle), showTool: false });
      void active;
    }
  }

  function updateBodies(alpha, dt) {
    for (const p of match.projectiles) {
      if (p.wait > 0) continue;
      const body = ensureBody('p', p.id, () => models.projectile(p.type));
      const o = body.object;
      o.position.set(lerp(p.px, p.x, alpha), -lerp(p.py, p.y, alpha), 2);
      if (p.type === 'rocket' || p.type === 'seeker') o.rotation.set(0, 0, Math.atan2(-p.vy, p.vx));
      else if (p.type === 'airbomb') o.rotation.set(0, 0, Math.atan2(-p.vy, p.vx) + Math.PI / 2);
      else if (p.type === 'bison') {
        o.scale.x = p.facing;
        o.children.forEach(c => { if (c.name === 'leg') c.rotation.z = Math.sin(p.walkPhase * 1.6 + c.position.z) * 0.5; });
      } else o.rotation.z = -p.rot;
      const light = o.getObjectByName('light');
      if (light) light.visible = Math.floor(time * 6) % 2 === 0 || p.trigger !== null;
      if (p.type === 'dynamite' || p.type === 'grenade' || p.type === 'cluster') {
        const flash = p.fuse !== null && p.fuse < 1.6 && Math.floor(time * 12) % 2 === 0;
        o.scale.setScalar(flash ? 1.14 : 1);
      }
    }
    for (const o of match.objects) {
      const body = ensureBody('o', o.id, () => (o.type === 'barrel' ? models.barrel(o.skin) : models.crate(o.kind)));
      body.object.position.set(lerp(o.px, o.x, alpha), -lerp(o.py, o.y, alpha) - (o.type === 'barrel' ? 0 : 1), 0);
      const chute = body.object.getObjectByName('parachute');
      if (chute) {
        chute.visible = o.parachute;
        body.object.rotation.z = o.parachute ? Math.sin(time * 1.7 + o.id) * 0.12 : 0;
      }
      if (o.fuse !== null) body.object.scale.setScalar(1 + Math.sin(time * 40) * 0.05);
    }
    for (const g of match.graves) {
      const body = ensureBody('g', g.id, () => models.grave(TEAM_COLORS[match.teams[g.team].color % TEAM_COLORS.length]));
      body.object.position.set(lerp(g.px, g.x, alpha), -lerp(g.py, g.y, alpha) - 6, 0);
    }
    for (const [key, body] of bodies) {
      if (body.seen !== frames) {
        scene.remove(body.object);
        bodies.delete(key);
      }
    }
    void dt;
  }

  function updateAim(ui) {
    const t = match.turn;
    const w = match.worms[t.worm];
    const aiming = t.phase === 'aiming' && w?.alive && ui.humanTurn;
    pointer.visible = Boolean(w?.alive && (t.phase === 'aiming' || t.phase === 'ready'));
    if (pointer.visible) {
      const color = TEAM_COLORS[match.teams[w.team].color % TEAM_COLORS.length].light;
      pointer.children[0].material.color.set(color);
      pointer.position.set(w.x, -w.y + 38 + Math.sin(time * 4) * 3, 4);
    }
    const def = WEAPONS[t.weapon];
    const directional = aiming && def && (def.mode === 'charge' || t.weapon === 'shotgun' || t.weapon === 'haymaker' || t.weapon === 'drill' || t.weapon === 'bison' || t.weapon === 'plank');
    crosshair.visible = Boolean(directional && t.weapon !== 'bison');
    const angle = (w?.aim ?? 0) * Math.PI / 180;
    if (crosshair.visible) {
      const reach = t.weapon === 'shotgun' ? 78 : 58;
      crosshair.position.set(w.x + w.facing * Math.cos(angle) * reach, -w.y + Math.sin(angle) * reach, 8);
    }
    const charge = aiming && def?.mode === 'charge' ? t.charge : 0;
    dots.forEach((dot, i) => {
      const visible = aiming && def?.mode === 'charge' && charge > 0 && i < Math.ceil(charge * dots.length);
      dot.visible = visible;
      if (!visible) return;
      const distance = 26 + i * 6.2;
      dot.position.set(w.x + w.facing * Math.cos(angle) * distance, -w.y + Math.sin(angle) * distance, 8);
      const k = i / (dots.length - 1);
      dot.material.color.setRGB(1, 1 - k * 0.6, 0.35 - k * 0.3);
      dot.scale.setScalar(5 + k * 4);
    });
    const target = t.target;
    marker.visible = Boolean(aiming && target);
    if (marker.visible) marker.position.set(target.x, -target.y, 10);
    const targeting = aiming && def?.mode === 'target' && ui.cursor;
    cursor.visible = Boolean(targeting);
    if (targeting) cursor.position.set(ui.cursor.x, -ui.cursor.y, 12);
    plank.visible = Boolean(targeting && t.weapon === 'plank');
    if (plank.visible) {
      const length = WEAPONS.plank.length;
      plank.scale.set(length, WEAPONS.plank.thickness, 10);
      plank.position.set(ui.cursor.x, -ui.cursor.y, 8);
      plank.rotation.z = angle;
    }
    const assist = ui.assist ?? 'short';
    const showPath = aiming && assist !== 'off' && canPreview(t.weapon) && t.charging && t.charge > 0.04;
    if (showPath) {
      const points = previewShot(match, w, t.weapon, { power: Math.max(0.12, t.charge), fuse: t.fuse, seconds: assist === 'long' ? 5 : 0.85 });
      path.forEach((dot, i) => {
        const p = points[i + 3];
        dot.visible = Boolean(p) && i < path.length;
        if (dot.visible) {
          dot.position.set(p.x, -p.y, 9);
          dot.material.opacity = 0.75 * (1 - i / path.length * 0.55);
        }
      });
    } else path.forEach(dot => { dot.visible = false; });
  }

  function updateLabels() {
    labels.length = 0;
    const t = match.turn;
    for (const w of match.worms) {
      if (!w.alive) continue;
      const team = TEAM_COLORS[match.teams[w.team].color % TEAM_COLORS.length];
      labels.push({ x: w.x, y: -w.y + 26 * w.scale, name: w.name, hp: w.hp, color: css(team.light), dark: css(team.dark), shape: team.shape, active: w.id === t.worm && t.phase !== 'result', boss: w.boss });
    }
  }

  const vector = new THREE.Vector3();
  function project(x, y, z = 0) {
    vector.set(x, y, z).project(camera);
    return { x: (vector.x * 0.5 + 0.5) * size.width, y: (-vector.y * 0.5 + 0.5) * size.height, depth: vector.z };
  }

  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  // Maps a point on the canvas (CSS pixels) to simulation coordinates on the play plane.
  function pick(px, py) {
    raycaster.setFromCamera(new THREE.Vector2((px / size.width) * 2 - 1, -(py / size.height) * 2 + 1), camera);
    return raycaster.ray.intersectPlane(plane, hit) ? { x: hit.x, y: -hit.y } : null;
  }

  function placeCamera() {
    const s = rig.state;
    const d = rig.distance();
    const shake = rig.shakeOffset(reducedMotion());
    const cp = Math.cos(s.pitch);
    camera.position.set(s.x + shake.x + d * Math.sin(s.yaw) * cp, s.y + shake.y + d * Math.sin(s.pitch), d * Math.cos(s.yaw) * cp);
    camera.lookAt(s.x + shake.x, s.y + shake.y, 0);
  }

  function measure(delta) {
    if (delta > 250) return;
    if (warmup > 0) { warmup--; return; }
    frames++;
    frameTime += delta;
    if (frames % 90 !== 0) return;
    if (frameTime / 90 > 24 && quality < QUALITY.length - 1) {
      setQuality(quality + 1);
      warmup = 45;
    }
    frameTime = 0;
  }

  let lastWater = null;
  function render(dt, alpha, ui = {}) {
    if (disposed || !match) return;
    frames++;
    const calm = reducedMotion();
    const step = ui.paused ? 0 : Math.min(dt, 0.1);
    time += step;
    director.impactAge += step;
    if (!ui.paused) measure(Math.min(dt, 0.1) * 1000);
    const changed = terrain.sync(match.terrain);
    if (changed) scenery.sync(match.terrain, changed);
    scenery.update(step, time, match.wind);
    if (lastWater !== match.waterY) {
      world.setWaterLevel(match.waterY);
      lastWater = match.waterY;
    }
    updateWorms(alpha, step, calm, ui);
    updateBodies(alpha, step);
    updateAim(ui);
    directCamera(ui.cameraMode ?? 'follow');
    rig.update(step, { reduced: calm, sway: ui.sway ?? true });
    placeCamera();
    world.update(step, camera, { x: rig.state.x, y: rig.state.y, reach: rig.state.height * camera.aspect * 0.8 }, match.wind);
    effects.update(step, camera, ui.paused ? null : match);
    ambient.update(step, { x: rig.state.x, y: rig.state.y, width: rig.state.height * camera.aspect, height: rig.state.height }, match.wind, calm);
    renderer.render(scene, camera);
    updateLabels();
    overlayContext.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    overlayContext.clearRect(0, 0, size.width, size.height);
    drawLabels(overlayContext, labels, project, size, { ...ui, floaters: effects.floaters });
  }

  resize();
  return {
    renderer,
    load,
    render,
    resize,
    pick,
    project,
    handleEvent,
    setQuality,
    get rig() { return rig; },
    get quality() { return quality; },
    stats: () => ({ quality, ratio: size.ratio, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
    dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      terrain?.dispose();
      world?.dispose();
      effects?.dispose();
      scenery?.dispose();
      ambient?.dispose();
      renderer.dispose();
    },
  };
}
