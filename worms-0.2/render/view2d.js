// Compact Canvas 2D renderer used when WebGL is unavailable or its context is lost. It draws the same match
// (sky, terrain from the mask, sea, wormlings, projectiles, explosions) and exposes the same interface as the 3D view.
import { createRig, FOV } from '#render/camera-rig';
import { createDirector } from '#render/director';
import { drawLabels } from '#render/labels2d';
import { TEAM_COLORS } from '#render/models3d';
import { themeFor } from '#render/themes3d';
import { takeDirty } from '#sim/terrain';

const css = n => `#${n.toString(16).padStart(6, '0')}`;
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

export function createView2d({ overlay, reducedMotion }) {
  const g = overlay.getContext('2d');
  const ground = document.createElement('canvas');
  const groundContext = ground.getContext('2d');
  const director = createDirector();
  const size = { width: 0, height: 0, ratio: 1 };
  let match = null;
  let rig = null;
  let theme = themeFor('meadow');
  let image = null;
  let time = 0;
  const blasts = [];
  const floaters = [];
  const labels = [];

  function resize() {
    const box = overlay.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    size.width = box.width;
    size.height = box.height;
    size.ratio = Math.min(window.devicePixelRatio || 1, 2);
    overlay.width = Math.round(box.width * size.ratio);
    overlay.height = Math.round(box.height * size.ratio);
    rig?.setAspect(box.width / box.height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(overlay.parentElement);

  function paint(x0, x1) {
    const { w, h, cells } = match.terrain;
    const top = rgb(theme.terrain.grass);
    const light = rgb(theme.terrain.grassLight);
    const dirt = rgb(theme.terrain.dirt);
    const deep = rgb(theme.terrain.dirtDeep);
    const scorch = rgb(theme.terrain.scorch);
    const rock = rgb(theme.terrain.rock);
    const plank = rgb(theme.terrain.plank);
    const data = image.data;
    for (let x = x0; x <= x1; x++) {
      let depth = 0;
      for (let y = 0; y < h; y++) {
        const i = (y * w + x) * 4;
        const cell = cells[y * w + x];
        if (!cell || y >= match.waterY + 60) {
          depth = 0;
          data[i + 3] = 0;
          continue;
        }
        let c;
        if (cell === 3) c = rock;
        else if (cell === 4) c = plank;
        else if (depth < 3) c = light;
        else if (depth < 9) c = top;
        else {
          const k = Math.min(1, (depth - 9) / 80);
          c = [lerp(dirt[0], deep[0], k), lerp(dirt[1], deep[1], k), lerp(dirt[2], deep[2], k)];
        }
        if (cell === 2 && depth < 14) c = scorch;
        const grain = ((x * 7 + y * 13) % 11) - 5;
        data[i] = c[0] + grain;
        data[i + 1] = c[1] + grain;
        data[i + 2] = c[2] + grain;
        data[i + 3] = 255;
        depth++;
      }
    }
    groundContext.putImageData(image, 0, 0, x0, 0, x1 - x0 + 1, h);
  }

  function load(next, nextTheme = themeFor(next.config.theme)) {
    match = next;
    theme = nextTheme;
    ground.width = match.terrain.w;
    ground.height = match.terrain.h;
    image = groundContext.createImageData(match.terrain.w, match.terrain.h);
    paint(0, match.terrain.w - 1);
    takeDirty(match.terrain);
    rig = createRig({ width: match.terrain.w, waterY: match.waterY, aspect: size.width / size.height || 16 / 9 });
    director.reset();
    blasts.length = 0;
    floaters.length = 0;
    const first = match.worms[match.turn.worm] ?? match.worms[0];
    rig.look(first.x, -first.y + 12, 330, true);
  }

  const scale = () => (size.height || 1) / rig.state.height;
  const toScreen = (x, ySim) => ({ x: (x - rig.state.x) * scale() + size.width / 2, y: (ySim + rig.state.y) * scale() + size.height / 2 });
  const project = (x, yUp) => ({ x: (x - rig.state.x) * scale() + size.width / 2, y: (rig.state.y - yUp) * scale() + size.height / 2, depth: 0 });
  const pick = (px, py) => ({ x: (px - size.width / 2) / scale() + rig.state.x, y: (py - size.height / 2) / scale() - rig.state.y });

  function background() {
    const sky = g.createLinearGradient(0, 0, 0, size.height);
    sky.addColorStop(0, css(theme.sky.top));
    sky.addColorStop(0.55, css(theme.sky.mid));
    sky.addColorStop(1, css(theme.sky.bottom));
    g.fillStyle = sky;
    g.fillRect(0, 0, size.width, size.height);
    const horizon = toScreen(0, match.waterY).y;
    theme.mountains.slice(0, 3).forEach((color, layer) => {
      g.fillStyle = css(color);
      g.beginPath();
      g.moveTo(0, horizon);
      for (let x = 0; x <= size.width; x += 24) {
        const k = x / size.width;
        const height = (90 + layer * 50) * scale() * (0.6 + 0.4 * Math.sin(k * (4 + layer * 2) + layer * 1.7) + 0.2 * Math.sin(k * 15 + layer));
        g.lineTo(x, horizon - Math.max(0, height) - rig.state.x * 0.02 * (layer + 1));
      }
      g.lineTo(size.width, horizon);
      g.closePath();
      g.fill();
    });
  }

  function sea() {
    const y = toScreen(0, match.waterY).y;
    const fill = g.createLinearGradient(0, y, 0, size.height);
    fill.addColorStop(0, css(theme.water.shallow));
    fill.addColorStop(1, css(theme.water.deep));
    g.fillStyle = fill;
    g.fillRect(0, y, size.width, Math.max(0, size.height - y));
    g.strokeStyle = `${css(theme.water.foam)}aa`;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= size.width; x += 12) {
      const wy = y + Math.sin(x * 0.04 + time * 2) * 2.5;
      if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
    }
    g.stroke();
  }

  function worm(w) {
    const team = TEAM_COLORS[match.teams[w.team].color % TEAM_COLORS.length];
    const p = toScreen(lerp(w.px, w.x, 1), lerp(w.py, w.y, 1));
    const s = scale() * w.scale;
    g.save();
    g.translate(p.x, p.y);
    g.scale(s * (w.facing || 1), s);
    g.fillStyle = css(team.body);
    g.strokeStyle = '#1b2230';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-6, 9);
    g.quadraticCurveTo(-8, -2, -6, -10);
    g.quadraticCurveTo(0, -17, 6, -10);
    g.quadraticCurveTo(8, -2, 6, 9);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = css(team.dark);
    g.fillRect(-7, -9, 14, 3.4);
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(2, -6, 2.6, 0, Math.PI * 2); g.arc(5.2, -6, 2.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1b2230';
    g.beginPath(); g.arc(3, -6, 1.1, 0, Math.PI * 2); g.arc(5.8, -6, 1, 0, Math.PI * 2); g.fill();
    if (w.id === match.turn.worm && match.turn.phase === 'aiming') {
      g.rotate(-(w.aim * Math.PI) / 180);
      g.fillStyle = '#44503a';
      g.fillRect(4, -2, 22, 4);
    }
    g.restore();
  }

  function things() {
    for (const o of match.objects) {
      const p = toScreen(o.x, o.y);
      g.fillStyle = o.type === 'barrel' ? '#d8402a' : '#c9904e';
      g.fillRect(p.x - 8 * scale(), p.y - 9 * scale(), 16 * scale(), 18 * scale());
      if (o.parachute) {
        g.fillStyle = '#f4efe0';
        g.beginPath(); g.arc(p.x, p.y - 26 * scale(), 16 * scale(), Math.PI, 0); g.fill();
      }
    }
    for (const grave of match.graves) {
      const p = toScreen(grave.x, grave.y);
      g.fillStyle = '#b9bcc4';
      g.fillRect(p.x - 5 * scale(), p.y - 9 * scale(), 10 * scale(), 12 * scale());
    }
    for (const q of match.projectiles) {
      if (q.wait > 0) continue;
      const p = toScreen(q.x, q.y);
      g.fillStyle = q.type === 'rocket' || q.type === 'seeker' ? '#e8553a' : q.type === 'mine' ? '#3b4650' : '#5e7a3a';
      g.beginPath(); g.arc(p.x, p.y, Math.max(2, q.r * scale()), 0, Math.PI * 2); g.fill();
    }
    if (match.turn.phase === 'aiming') {
      const w = match.worms[match.turn.worm];
      if (w?.alive) {
        const a = (w.aim * Math.PI) / 180;
        const p = toScreen(w.x + w.facing * Math.cos(a) * 52, w.y - Math.sin(a) * 52);
        g.strokeStyle = '#ffe28a';
        g.lineWidth = 2;
        g.beginPath(); g.arc(p.x, p.y, 6, 0, Math.PI * 2); g.moveTo(p.x - 10, p.y); g.lineTo(p.x + 10, p.y); g.moveTo(p.x, p.y - 10); g.lineTo(p.x, p.y + 10); g.stroke();
      }
    }
    for (const b of blasts) {
      const p = toScreen(b.x, b.y);
      const k = 1 - b.life / b.max;
      g.fillStyle = `rgba(255,${Math.round(190 - k * 120)},60,${(1 - k) * 0.85})`;
      g.beginPath(); g.arc(p.x, p.y, b.radius * (0.4 + k * 0.9) * scale(), 0, Math.PI * 2); g.fill();
    }
  }

  return {
    kind: '2d',
    load,
    resize,
    pick,
    project,
    setQuality() {},
    setAuto() {},
    handleEvent(event) {
      director.event(event, rig);
      if (event.type === 'explosion') blasts.push({ x: event.x, y: event.y, radius: event.radius, life: 0.5, max: 0.5 });
      if (event.type === 'splash') blasts.push({ x: event.x, y: event.y, radius: 16, life: 0.4, max: 0.4 });
      if (event.type === 'damage') floaters.push({ x: event.x, y: -event.y, text: `-${event.amount}`, color: '#ffe28a', age: 0, life: 1.3 });
    },
    get rig() { return rig; },
    get quality() { return 0; },
    stats: () => ({ quality: 0, ratio: size.ratio, calls: 0, triangles: 0 }),
    render(dt, alpha, ui = {}) {
      if (!match) return;
      const step = ui.paused ? 0 : Math.min(dt, 0.1);
      time += step;
      director.tick(step);
      const dirty = match.terrain.dirty;
      if (dirty) {
        paint(Math.max(0, dirty.x0), Math.min(match.terrain.w - 1, dirty.x1));
        takeDirty(match.terrain);
      }
      director.direct(match, rig, ui.cameraMode ?? 'follow');
      rig.update(step, { reduced: reducedMotion(), sway: false });
      for (const b of blasts) b.life -= step;
      for (let i = blasts.length - 1; i >= 0; i--) if (blasts[i].life <= 0) blasts.splice(i, 1);
      for (const f of floaters) f.age += step;
      for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].age > floaters[i].life) floaters.splice(i, 1);
      g.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
      g.clearRect(0, 0, size.width, size.height);
      background();
      const origin = toScreen(0, 0);
      g.imageSmoothingEnabled = true;
      g.drawImage(ground, origin.x, origin.y, match.terrain.w * scale(), match.terrain.h * scale());
      sea();
      for (const w of match.worms) if (w.alive) worm(w);
      things();
      labels.length = 0;
      const turn = match.turn;
      for (const w of match.worms) {
        if (!w.alive) continue;
        const team = TEAM_COLORS[match.teams[w.team].color % TEAM_COLORS.length];
        labels.push({ x: w.x, y: -w.y + 26 * w.scale, name: w.name, hp: w.hp, color: css(team.light), shape: team.shape, active: w.id === turn.worm && turn.phase !== 'result', boss: w.boss });
      }
      drawLabels(g, labels, project, size, { ...ui, floaters });
    },
    dispose() {
      observer.disconnect();
    },
  };
}

export { FOV };
