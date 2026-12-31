/* Canvas 2D drawing: the whole scene when 3D is unavailable, and the top layer
 * (swipe trail, hints, rope numbers, particles) in both views. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const GROUND = 522;

  const SKIES = [
    { sky: ['#6fc4ff', '#d8f4ff'], far: '#9bd67a', near: '#6cb84c', ground: '#4f9a3a' },
    { sky: ['#8fd0c0', '#e8f6d8'], far: '#3f8a5c', near: '#2c6a42', ground: '#355f2c' },
    { sky: ['#ffb27a', '#ffe9b8'], far: '#8a9a4c', near: '#6a7a34', ground: '#4c6a3c' },
    { sky: ['#0e1440', '#3a4488'], far: '#232a52', near: '#1a2040', ground: '#1c3038' },
    { sky: ['#8fb8e8', '#eef6ff'], far: '#c4d8f0', near: '#e4eefc', ground: '#f4f8ff' },
    { sky: ['#2a1458', '#9a4ab0'], far: '#3a2a6e', near: '#2a1e54', ground: '#1e3a48' },
  ];

  const random = seed => () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };

  function circle(ctx, x, y, r, fill, stroke, width = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function ellipse(ctx, x, y, rx, ry, fill, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), angle, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function polygon(ctx, points, fill) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ctx, points, color, width, dash) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash || []);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function starPath(ctx, x, y, r, angle = -Math.PI / 2, squash = 1) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = angle + i * Math.PI / 5;
      const size = i % 2 ? r * 0.48 : r;
      const px = x + Math.cos(a) * size * squash;
      const py = y + Math.sin(a) * size;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }

  function heartPath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.4, y, x - r * 0.7, y - r, x, y - r * 0.3);
    ctx.bezierCurveTo(x + r * 0.7, y - r, x + r * 1.4, y, x, y + r * 0.9);
    ctx.closePath();
  }

  function drawScenery(ctx, world) {
    const colors = SKIES[world];
    const next = random(world * 977 + 13);
    const sky = ctx.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, colors.sky[0]);
    sky.addColorStop(1, colors.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 960, 540);

    if (world === 0 || world === 1) {
      circle(ctx, 830, 90, 62, '#fff6b830');
      circle(ctx, 830, 90, 42, '#fff0a0');
    } else if (world === 2) {
      circle(ctx, 200, 330, 70, '#fff0b0');
    } else if (world === 3 || world === 5) {
      for (let i = 0; i < 90; i += 1) circle(ctx, next() * 960, next() * 330, next() * 1.6 + 0.4, '#ffffffcc');
      circle(ctx, 820, 90, 36, '#f4f0d0');
      circle(ctx, 806, 82, 32, colors.sky[0]);
    }

    const hills = (base, height, color, count) => {
      ctx.beginPath();
      ctx.moveTo(0, 540);
      ctx.lineTo(0, base);
      const step = 960 / count;
      for (let i = 0; i < count; i += 1) {
        ctx.quadraticCurveTo(step * (i + 0.5), base - height * (0.5 + next()), step * (i + 1), base - height * next() * 0.3);
      }
      ctx.lineTo(960, 540);
      ctx.fillStyle = color;
      ctx.fill();
    };
    hills(420, 110, colors.far, 4);

    const pine = (x, y, h, color, snow) => {
      for (let k = 0; k < 3; k += 1) {
        const w = h * (0.34 - k * 0.07);
        const top = y - h * (0.55 + k * 0.22);
        polygon(ctx, [[x - w, y - h * (0.12 + k * 0.22)], [x, top], [x + w, y - h * (0.12 + k * 0.22)]], color);
        if (snow) polygon(ctx, [[x - w * 0.4, top + h * 0.12], [x, top], [x + w * 0.4, top + h * 0.12]], '#ffffff');
      }
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - h * 0.03, y - h * 0.14, h * 0.06, h * 0.16);
    };

    if (world === 1) {
      for (let i = 0; i < 18; i += 1) pine(next() * 960, 430 + next() * 40, 120 + next() * 150, '#2f7048aa');
      for (let i = 0; i < 4; i += 1) polygon(ctx, [[120 + i * 230, -20], [190 + i * 230, -20], [70 + i * 230, 540], [-60 + i * 230, 540]], '#fff8c018');
    }
    if (world === 3) {
      for (let i = 0; i < 5; i += 1) {
        const x = 60 + i * 200 + next() * 60;
        const w = 70 + next() * 40;
        const y = 440;
        ctx.fillStyle = '#151a36';
        ctx.fillRect(x, y - 60, w, 90);
        polygon(ctx, [[x - 10, y - 60], [x + w / 2, y - 110], [x + w + 10, y - 60]], '#10142a');
        ctx.fillStyle = '#ffd36a';
        ctx.fillRect(x + 14, y - 42, 14, 16);
        ctx.fillRect(x + w - 30, y - 42, 14, 16);
      }
    }
    if (world === 4) for (let i = 0; i < 14; i += 1) pine(next() * 960, 440 + next() * 40, 90 + next() * 110, '#3f6a72', true);

    hills(490, 60, colors.near, 6);
    ctx.fillStyle = colors.ground;
    ctx.fillRect(0, GROUND, 960, 540 - GROUND);

    if (world === 0) {
      for (let i = 0; i < 40; i += 1) {
        const x = next() * 960;
        const y = 488 + next() * 46;
        for (let p = 0; p < 5; p += 1) circle(ctx, x + Math.cos(p * 1.26) * 4, y + Math.sin(p * 1.26) * 4, 3, ['#fff', '#ffd23d', '#ff7aa8'][i % 3]);
        circle(ctx, x, y, 2.4, '#b4781c');
      }
    } else if (world === 2) {
      ellipse(ctx, 480, 536, 520, 26, '#6a9aa4');
      for (let i = 0; i < 60; i += 1) {
        const x = next() * 960;
        const h = 30 + next() * 60;
        line(ctx, [[x, 540], [x + next() * 14 - 7, 540 - h]], '#4a5a24', 3);
        if (i % 4 === 0) ellipse(ctx, x, 540 - h, 4, 11, '#6e4a22');
      }
    } else if (world === 5) {
      for (let i = 0; i < 16; i += 1) {
        const x = next() * 960;
        const h = 24 + next() * 60;
        ctx.fillStyle = '#d8c8f0';
        ctx.fillRect(x - 4, 540 - h, 8, h);
        const color = ['#5af0d0', '#ff7ad8', '#9a8aff'][i % 3];
        circle(ctx, x, 540 - h, h * 0.62, `${color}30`);
        ctx.beginPath();
        ctx.arc(x, 540 - h, h * 0.4, Math.PI, 0);
        ctx.fillStyle = color;
        ctx.fill();
      }
    }
  }

  function drawPart(ctx, part, cx, cy) {
    const [x, y] = [cx + part.at[0], cy - part.at[1]];
    const tilt = (part.tilt || 0) * Math.PI / 180;
    if (part.kind === 'ball' && part.r >= 20 && part.at[1] > 20) {
      // A hat crown: only the dome above the brim shows, so it never hides the eyes.
      ctx.beginPath();
      ctx.ellipse(x, y, part.r * part.scale[0], part.r * part.scale[1], 0, Math.PI, TAU);
      ctx.fillStyle = part.color;
      ctx.fill();
    } else if (part.kind === 'ball') ellipse(ctx, x, y, part.r * part.scale[0], part.r * part.scale[1], part.color);
    else if (part.kind === 'disc') circle(ctx, x, y, part.r, part.color);
    else if (part.kind === 'ring') {
      ctx.beginPath();
      ctx.ellipse(x, y, part.r, part.flat ? part.r * 0.3 : part.r, 0, part.flat ? 0 : Math.PI * (part.r > 30 ? 1 : 0), TAU);
      ctx.lineWidth = part.tube * 2;
      ctx.strokeStyle = part.color;
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      if (part.kind === 'cone') polygon(ctx, [[-part.r, part.h / 2], [0, -part.h / 2], [part.r, part.h / 2]], part.color);
      else {
        const [w, h] = part.kind === 'rod' ? [part.r * 2, part.h] : part.size;
        ctx.fillStyle = part.color;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
  }

  function drawBison(ctx, goal, state, outfit) {
    const { x } = goal;
    const y = goal.y - 16;
    const { mood = 'idle', look = [x, 0], time = 0 } = state;
    const fur = outfit.fur || ['#6a4128', '#8a5a36'];
    const breathe = Math.sin(time * 2.4) * 1.4;
    const jump = mood === 'happy' ? Math.abs(Math.sin(time * 9)) * 7 : 0;

    ellipse(ctx, x, goal.y + 66, 62, 11, '#0000002a');
    ctx.fillStyle = '#8a5c34';
    ctx.fillRect(x - 40, goal.y + 46, 80, 26);
    if (goal.y >= 300 && goal.y + 72 < GROUND && !state.preview) {
      ctx.fillStyle = '#6e4626';
      ctx.fillRect(x - 17, goal.y + 66, 34, GROUND - goal.y - 56);
    }
    ellipse(ctx, x, goal.y + 72, 40, 9, '#6e4626');
    ellipse(ctx, x, goal.y + 46, 40, 10, '#d8a86a');
    ellipse(ctx, x, goal.y + 46, 24, 6, '#b8884c');

    ctx.save();
    ctx.translate(0, -jump);
    const back = outfit.parts.filter(part => part.at[2] < -8);
    back.forEach(part => drawPart(ctx, part, x, y));
    ellipse(ctx, x, goal.y + 24, 36 + breathe * 0.4, 30 + breathe, fur[0]);
    ellipse(ctx, x, goal.y + 30, 20, 20, fur[1]);
    [-18, 18].forEach(dx => ellipse(ctx, x + dx, goal.y + 47, 11, 8, '#2e1c10'));
    line(ctx, [[x + 34, goal.y + 22], [x + 48, goal.y + 34 + Math.sin(time * 5) * 6]], fur[0], 5);
    ellipse(ctx, x + 48, goal.y + 36 + Math.sin(time * 5) * 6, 5, 7, '#2e1c10');
    [-1, 1].forEach(side => {
      ellipse(ctx, x + side * 33, y - 6, 11, 7, fur[0], side * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + side * 24, y - 18);
      ctx.quadraticCurveTo(x + side * 46, y - 20, x + side * 36, y - 42);
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#efe2c0';
      ctx.stroke();
    });
    circle(ctx, x, y, 34, fur[0]);
    if (!outfit.hat) [[-14, -28, 12], [0, -32, 14], [14, -28, 12], [-6, -22, 12], [8, -22, 12]].forEach(([dx, dy, r]) => circle(ctx, x + dx, y + dy, r, fur[1]));

    const angle = Math.atan2(look[1] - y, look[0] - x);
    const blink = Math.sin(time * 1.7) > 0.985;
    [-13, 13].forEach(dx => {
      if (mood === 'happy' || blink) {
        line(ctx, [[x + dx - 7, y - 4], [x + dx, y - 9], [x + dx + 7, y - 4]], '#24140a', 3);
        return;
      }
      ellipse(ctx, x + dx, y - 5, 9, 10, '#ffffff');
      circle(ctx, x + dx + Math.cos(angle) * 4, y - 5 + Math.sin(angle) * 4, mood === 'open' ? 5.5 : 4.5, '#1c100a');
      circle(ctx, x + dx + Math.cos(angle) * 4 - 1.6, y - 7 + Math.sin(angle) * 4, 1.6, '#ffffff');
      if (mood === 'sad') line(ctx, [[x + dx - 9, y - 13 + (dx < 0 ? 0 : -6)], [x + dx + 9, y - 13 + (dx < 0 ? -6 : 0)]], '#24140a', 3);
    });

    ellipse(ctx, x, y + 17, 25, 18, '#c89a6c');
    [-9, 9].forEach(dx => ellipse(ctx, x + dx, y + 9, 3.2, 4.2, '#4a2c18', dx * 0.03));
    const open = mood === 'open' ? 12 : mood === 'happy' ? 4 + Math.abs(Math.sin(time * 14)) * 6 : 0;
    if (open) {
      ellipse(ctx, x, y + 22, 13, open, '#3a1410');
      ellipse(ctx, x, y + 22 + open * 0.45, 8, open * 0.4, '#f06a78');
    } else {
      ctx.beginPath();
      if (mood === 'sad') ctx.arc(x, y + 29, 9, Math.PI * 1.2, Math.PI * 1.8);
      else ctx.arc(x, y + 14, 11, Math.PI * 0.22, Math.PI * 0.78);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#4a2c18';
      ctx.stroke();
    }
    outfit.parts.filter(part => part.at[2] >= -8).sort((a, b) => a.at[2] - b.at[2]).forEach(part => drawPart(ctx, part, x, y));
    ctx.restore();
  }

  function drawCandy(ctx, x, y, r, wrapper, angle = 0) {
    const [base, accent] = wrapper.colors;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    [-1, 1].forEach(side => polygon(ctx, [[side * r * 0.8, 0], [side * r * 1.55, -r * 0.55], [side * r * 1.4, 0], [side * r * 1.55, r * 0.55]], accent));
    circle(ctx, 0, 0, r, base);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.clip();
    if (wrapper.pattern === 'swirl') {
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(Math.cos(i * TAU / 4) * r * 0.5, Math.sin(i * TAU / 4) * r * 0.5, r * 0.5, i * TAU / 4, i * TAU / 4 + Math.PI);
        ctx.lineWidth = r * 0.2;
        ctx.strokeStyle = accent;
        ctx.stroke();
      }
    } else if (wrapper.pattern === 'stripes') {
      for (let i = -2; i <= 2; i += 2) { ctx.fillStyle = accent; ctx.fillRect(i * r * 0.4 - r * 0.16, -r, r * 0.32, r * 2); }
    } else if (wrapper.pattern === 'dots') {
      [[-0.4, -0.3], [0.35, -0.45], [0.45, 0.3], [-0.3, 0.45], [0, 0]].forEach(([dx, dy]) => circle(ctx, dx * r, dy * r, r * 0.14, accent));
    } else if (wrapper.pattern === 'star') {
      starPath(ctx, 0, 0, r * 0.68);
      ctx.fillStyle = accent;
      ctx.fill();
    }
    ctx.restore();
    ellipse(ctx, -r * 0.32, -r * 0.42, r * 0.32, r * 0.2, '#ffffffaa', -0.6);
    ctx.restore();
  }

  function drawBar(ctx, shape, fill) {
    line(ctx, [[shape.x1, shape.y1], [shape.x2, shape.y2]], fill, 22);
  }

  function drawThorn(ctx, shape) {
    drawBar(ctx, shape, '#3a2a22');
    const length = Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1);
    const count = Math.max(2, Math.round(length / 16));
    const nx = -Math.sin(shape.angle);
    const ny = Math.cos(shape.angle);
    for (let i = 0; i <= count; i += 1) {
      const x = shape.x1 + (shape.x2 - shape.x1) * i / count;
      const y = shape.y1 + (shape.y2 - shape.y1) * i / count;
      const side = i % 2 ? 1 : -1;
      polygon(ctx, [[x - 5 * Math.cos(shape.angle), y - 5 * Math.sin(shape.angle)], [x + nx * side * 17, y + ny * side * 17], [x + 5 * Math.cos(shape.angle), y + 5 * Math.sin(shape.angle)]], '#e8e2d0');
    }
    line(ctx, [[shape.x1, shape.y1], [shape.x2, shape.y2]], '#5a7a2a', 7, [10, 12]);
  }

  function drawMushroom(ctx, shape) {
    const length = Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1);
    ctx.save();
    ctx.translate(shape.x, shape.y);
    ctx.rotate(shape.angle);
    ctx.fillStyle = '#f4e8d0';
    ctx.fillRect(-9, 4, 18, 20);
    ctx.beginPath();
    ctx.ellipse(0, 8, length / 2 + 10, 20, 0, Math.PI, 0);
    ctx.fillStyle = '#e0483c';
    ctx.fill();
    for (let i = 0; i < 4; i += 1) ellipse(ctx, -length / 3 + i * length / 4.5, -2 - (i % 2) * 4, 7, 4, '#fff6ee');
    ctx.restore();
  }

  function drawLog(ctx, x, y, inside, time, exit) {
    circle(ctx, x, y, 34, '#7a4a24', '#4a2a12', 4);
    circle(ctx, x, y, 26, '#c8945a');
    circle(ctx, x, y, 20, '#2a140a');
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      const a = time * (exit === undefined ? 3 : -3) + i * TAU / 3;
      ctx.arc(x, y, 8 + i * 4, a, a + 2.2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = inside;
      ctx.stroke();
    }
    if (exit !== undefined) {
      const a = exit * Math.PI / 180;
      polygon(ctx, [[x + Math.cos(a) * 52, y + Math.sin(a) * 52], [x + Math.cos(a + 0.3) * 37, y + Math.sin(a + 0.3) * 37], [x + Math.cos(a - 0.3) * 37, y + Math.sin(a - 0.3) * 37]], inside);
    }
  }

  const LOG_COLOURS = ['#4ff0d0', '#ff8ad8', '#ffd24a'];

  function drawSpider(ctx, x, y, time, awake) {
    for (let i = 0; i < 4; i += 1) {
      const wiggle = awake ? Math.sin(time * 14 + i * 1.7) * 3 : 0;
      [-1, 1].forEach(side => line(ctx, [[x, y], [x + side * 13, y - 9 + i * 6 + wiggle], [x + side * 18, y - 2 + i * 6 + wiggle]], '#181018', 2.6));
    }
    circle(ctx, x, y + 3, 11, '#2a1a30');
    circle(ctx, x, y - 7, 7, '#3a2442');
    [-3, 3].forEach(dx => { circle(ctx, x + dx, y - 8, 2.4, '#ffffff'); circle(ctx, x + dx, y - 8, 1.1, '#d81c1c'); });
  }

  function ropePoint(points, fraction) {
    const at = Math.min(0.999, Math.max(0, fraction)) * (points.length - 1);
    const i = Math.floor(at);
    const t = at - i;
    return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
  }

  function createFlat({ canvas, engine }) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is unavailable');
    const backdrop = document.createElement('canvas');
    let backdropKey = '';
    let scale = 1;
    let particles = [];

    function resize() {
      const box = canvas.parentElement.getBoundingClientRect();
      if (!box.width) return;
      const ratio = Math.min(root.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.width * 9 / 16 * ratio);
      scale = canvas.width / 960;
      backdropKey = '';
    }

    function background(world) {
      const key = `${world}:${canvas.width}`;
      if (key !== backdropKey) {
        backdrop.width = canvas.width;
        backdrop.height = canvas.height;
        const back = backdrop.getContext('2d');
        back.setTransform(scale, 0, 0, scale, 0, 0);
        drawScenery(back, world);
        backdropKey = key;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(backdrop, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function burst(x, y, color, count, { speed = 170, size = 5, shape = 'dot', gravity = 320, life = 0.8 } = {}) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * TAU;
        const s = speed * (0.35 + Math.random() * 0.65);
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.2, gravity, life, age: 0, size: size * (0.6 + Math.random() * 0.7), color: Array.isArray(color) ? color[i % color.length] : color, shape });
      }
      if (particles.length > 500) particles = particles.slice(-500);
    }

    function updateParticles(dt) {
      particles = particles.filter(p => (p.age += dt) < p.life);
      for (const p of particles) {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
        if (p.shape === 'star') { starPath(ctx, p.x, p.y, p.size, p.age * 6); ctx.fillStyle = p.color; ctx.fill(); }
        else if (p.shape === 'heart') { heartPath(ctx, p.x, p.y, p.size); ctx.fillStyle = p.color; ctx.fill(); }
        else if (p.shape === 'leaf') ellipse(ctx, p.x, p.y, p.size, p.size * 0.5, p.color, p.age * 7 + p.size);
        else if (p.shape === 'ring') circle(ctx, p.x, p.y, p.size + p.age * 60, null, p.color, 2);
        else circle(ctx, p.x, p.y, p.size * 0.7, p.color);
      }
      ctx.globalAlpha = 1;
    }

    function event(name, detail, state) {
      const { world } = state;
      const candy = world.candy;
      if (name === 'star') burst(world.stars[detail.star].x, world.stars[detail.star].y, ['#ffe27a', '#ffffff', '#ffb000'], 18, { shape: 'star', size: 7, gravity: 120 });
      else if (name === 'cut' && detail.x !== null) burst(detail.x, detail.y, ['#f4d8a0', '#c89858'], 10, { speed: 110, size: 3.5 });
      else if (name === 'pop') burst(candy.x, candy.y, ['#c8f0ff', '#ffffff'], 16, { speed: 210, size: 4, gravity: 90, life: 0.5 });
      else if (name === 'puff') {
        const b = world.bellows[detail.bellows];
        const a = b.angle * Math.PI / 180;
        for (let i = 0; i < 12; i += 1) {
          const spread = a + (Math.random() - 0.5) * 0.5;
          const speed = 240 + Math.random() * 180;
          particles.push({ x: b.x + Math.cos(a) * 34, y: b.y + Math.sin(a) * 34, vx: Math.cos(spread) * speed, vy: Math.sin(spread) * speed, gravity: 0, life: 0.42, age: 0, size: 4 + Math.random() * 5, color: '#ffffffb0', shape: 'dot' });
        }
      } else if (name === 'bounce') burst(candy.x, candy.y + 14, '#fff0e0', 8, { speed: 120, size: 4 });
      else if (name === 'teleport') {
        const log = world.logs[detail.log];
        burst(log.x1, log.y1, LOG_COLOURS[detail.log % 3], 14, { shape: 'star', gravity: 0 });
        burst(log.x2, log.y2, LOG_COLOURS[detail.log % 3], 14, { shape: 'star', gravity: 0 });
      } else if (name === 'attach') burst(world.ropes[detail.rope].x, world.ropes[detail.rope].y, '#fff6b0', 10, { speed: 90, shape: 'ring', gravity: 0, life: 0.35, size: 3 });
      else if (name === 'win') burst(world.goal.x, world.goal.y - 30, ['#ff5a6e', '#ffd23d', '#4caf50', '#3a9bff', '#ffffff'], 70, { speed: 360, size: 6, shape: 'leaf', gravity: 420, life: 1.6 });
      else if (name === 'lose') burst(Math.min(950, Math.max(10, candy.x)), Math.min(530, Math.max(10, candy.y)), ['#f5a623', '#ffdf7a'], 26, { speed: 220, size: 5 });
      else if (name === 'gravity') burst(world.switches[0].x, world.switches[0].y, '#b890ff', 20, { speed: 160, shape: 'star', gravity: -200 * world.gravity });
      else if (name === 'firework') burst(detail.x, detail.y, detail.colors, 46, { speed: 270, size: 6, shape: 'star', gravity: 160, life: 1.3 });
    }

    function drawRopes(state) {
      const { world } = state;
      for (const stub of state.stubs) {
        ctx.globalAlpha = Math.max(0, Math.min(1, stub.life));
        line(ctx, stub.points.map(p => [p.x, p.y]), '#7a4a22', 6);
        line(ctx, stub.points.map(p => [p.x, p.y]), '#e8c48a', 2.5, [6, 6]);
        ctx.globalAlpha = 1;
      }
      world.ropes.forEach((rope, i) => {
        if (rope.pin) {
          const [x1, y1, x2, y2] = rope.pin.rail;
          line(ctx, [[x1, y1], [x2, y2]], '#00000050', 16);
          line(ctx, [[x1, y1], [x2, y2]], '#c8a064', 8);
        }
        if (rope.grab && rope.waiting) {
          line(ctx, Array.from({ length: 49 }, (_, k) => [rope.x + Math.cos(k / 48 * TAU + state.time * 0.4) * rope.grab, rope.y + Math.sin(k / 48 * TAU + state.time * 0.4) * rope.grab]), '#ffffffb0', 2.5, [8, 9]);
        }
        if (rope.attached) {
          const points = engine.ropeShape(world, i, 20);
          line(ctx, points, '#6a3e1c', 6.5);
          line(ctx, points, '#e8c48a', 3, [7, 7]);
        }
        if (rope.winch) {
          circle(ctx, rope.x, rope.y, 24, '#a8b4c4', '#4a5468', 3);
          const turn = rope.length / 16;
          for (let k = 0; k < 4; k += 1) line(ctx, [[rope.x, rope.y], [rope.x + Math.cos(turn + k * Math.PI / 2) * 20, rope.y + Math.sin(turn + k * Math.PI / 2) * 20]], '#4a5468', 3);
          circle(ctx, rope.x, rope.y, 8, '#ffd23d', '#8a5c10', 2);
          polygon(ctx, [[rope.x + 34, rope.y - 14], [rope.x + 40, rope.y - 4], [rope.x + 28, rope.y - 4]], '#ffffff');
          polygon(ctx, [[rope.x + 34, rope.y + 14], [rope.x + 40, rope.y + 4], [rope.x + 28, rope.y + 4]], '#ffffff');
        } else {
          circle(ctx, rope.x, rope.y, rope.pin ? 16 : 11, rope.grab ? '#ffd23d' : rope.pin ? '#e8453c' : '#8a5c34', '#3a2210', 3);
          circle(ctx, rope.x - 3, rope.y - 3, 3, '#ffffff90');
        }
      });
    }

    function drawSpiders(state) {
      const { world } = state;
      world.ropes.forEach((rope, i) => {
        const spider = rope.spider;
        if (!spider) return;
        if (spider.gone) {
          const fall = state.falls.get(i);
          if (fall && fall.y < 600) drawSpider(ctx, fall.x, fall.y, state.time, true);
          return;
        }
        if (!rope.attached) {
          drawSpider(ctx, rope.x, rope.y, state.time, false);
          return;
        }
        const [x, y] = world.state === 'lost' && world.reason === 'spider'
          ? [world.candy.x, world.candy.y - 6]
          : ropePoint(engine.ropeShape(world, i, 20), spider.along / rope.length);
        drawSpider(ctx, x, y, state.time, spider.along > 0);
      });
    }

    function drawScene(state) {
      const { world, wrapper, outfit, time } = state;
      background(state.worldIndex);
      world.thorns.forEach(thorn => drawThorn(ctx, thorn.shape));
      world.mushrooms.forEach(shape => drawMushroom(ctx, shape));
      world.logs.forEach((log, i) => {
        drawLog(ctx, log.x1, log.y1, LOG_COLOURS[i % 3], time);
        drawLog(ctx, log.x2, log.y2, LOG_COLOURS[i % 3], time, log.angle);
      });
      world.bellows.forEach(bellows => {
        const squeeze = Math.max(0, 1 - (world.frame - bellows.puffed) / 12);
        ctx.save();
        ctx.translate(bellows.x, bellows.y);
        ctx.rotate(bellows.angle * Math.PI / 180);
        const h = 24 - squeeze * 13;
        polygon(ctx, [[-30, -h], [14, -7], [14, 7], [-30, h]], '#d8703a');
        for (let k = -2; k <= 0; k += 1) line(ctx, [[k * 10 - 4, -h * (0.55 - k * 0.2)], [k * 10 - 4, h * (0.55 - k * 0.2)]], '#8a3c18', 3);
        ctx.fillStyle = '#6a7488';
        ctx.fillRect(14, -6, 18, 12);
        line(ctx, [[-30, -h - 3], [16, -9]], '#7a4a22', 6);
        line(ctx, [[-30, h + 3], [16, 9]], '#7a4a22', 6);
        ctx.restore();
      });
      world.switches.forEach(button => {
        const color = world.gravity > 0 ? '#7ad8ff' : '#d88aff';
        circle(ctx, button.x, button.y, 30, `${color}40`);
        polygon(ctx, [[button.x, button.y - 24], [button.x + 17, button.y], [button.x, button.y + 24], [button.x - 17, button.y]], color);
        const d = world.gravity;
        polygon(ctx, [[button.x - 6, button.y - 3 * d], [button.x + 6, button.y - 3 * d], [button.x, button.y + 9 * d]], '#ffffff');
      });
      if (world.goal) drawBison(ctx, world.goal, state.bison, outfit);
      drawRopes(state);
      world.stars.forEach((star, i) => {
        if (star.taken) return;
        const squash = state.reducedMotion ? 1 : 0.55 + 0.45 * Math.abs(Math.cos(time * 2 + i));
        const y = star.y + (state.reducedMotion ? 0 : Math.sin(time * 3 + i) * 3);
        circle(ctx, star.x, y, 24, '#fff2a030');
        starPath(ctx, star.x, y, 18, -Math.PI / 2, squash);
        ctx.fillStyle = '#ffd23d';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#a86a10';
        ctx.stroke();
      });
      world.bubbles.forEach((bubble, i) => {
        if (!bubble.used) drawBubble(bubble.x, bubble.y + Math.sin(time * 2 + i) * 2);
      });
      if (state.candy.visible) {
        drawCandy(ctx, state.candy.x, state.candy.y, engine.RADIUS.candy * state.candy.scale, wrapper, state.candy.angle);
      }
      if (world.bubble !== null) drawBubble(world.candy.x, world.candy.y);
      drawSpiders(state);
    }

    function drawBubble(x, y) {
      circle(ctx, x, y, 31, '#b8ecff38', '#ffffffd0', 2.5);
      ellipse(ctx, x - 12, y - 15, 9, 5, '#ffffffd0', -0.7);
      circle(ctx, x + 14, y + 13, 3, '#ffffffb0');
    }

    function drawHud(state) {
      const { world, hint, selected } = state;
      if (state.golden) {
        for (const lasso of state.golden.lassos) {
          for (const [color, width] of [['#8a5c10', 9], ['#ffe27a', 5]]) {
            ctx.beginPath();
            ctx.moveTo(lasso.x1, lasso.y1);
            ctx.quadraticCurveTo((lasso.x1 + lasso.x2) / 2, Math.min(lasso.y1, lasso.y2) - 50, lasso.x2, lasso.y2);
            ctx.lineWidth = width;
            ctx.lineCap = 'round';
            ctx.strokeStyle = color;
            ctx.stroke();
          }
          circle(ctx, lasso.x2, lasso.y2, 24, null, '#ffd23d', 5);
        }
      }
      const pulse = state.reducedMotion ? 1 : 1 + Math.sin(state.time * 8) * 0.12;
      if (state.showNumbers && world.state === 'playing') {
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        world.ropes.forEach((rope, i) => {
          if (!rope.attached) return;
          const [x, y] = ropePoint(engine.ropeShape(world, i, 20), 0.4);
          circle(ctx, x, y, 12, '#fff7d6', '#2b2a33', 2);
          ctx.fillStyle = '#2b2a33';
          ctx.fillText(String(i + 1), x, y + 1);
        });
      }
      if (selected) circle(ctx, selected.x, selected.y, 40 * pulse, null, '#ffffff', 3);
      if (hint && hint.at) {
        const color = hint.ready ? '#fff200' : '#ffffff70';
        circle(ctx, hint.at.x, hint.at.y, (hint.ready ? 34 : 24) * pulse, null, color, hint.ready ? 5 : 3);
        if (hint.ghost) {
          circle(ctx, hint.ghost.x, hint.ghost.y, 17, '#ffffff40', color, 3);
          line(ctx, [[hint.at.x, hint.at.y], [hint.ghost.x, hint.ghost.y]], color, 3, [6, 8]);
        }
        if (hint.ready) {
          const bob = state.reducedMotion ? 0 : Math.sin(state.time * 10) * 5;
          const up = hint.at.y > 90 ? -1 : 1;
          polygon(ctx, [[hint.at.x, hint.at.y + up * (40 + bob)], [hint.at.x - 11, hint.at.y + up * (60 + bob)], [hint.at.x + 11, hint.at.y + up * (60 + bob)]], '#fff200');
        }
      }
      const points = state.swipe;
      for (let i = 1; i < points.length; i += 1) {
        const age = (state.now - points[i].at) / 180;
        if (age >= 1) continue;
        ctx.globalAlpha = 1 - age;
        const colors = state.trail.colors;
        line(ctx, [[points[i - 1].x, points[i - 1].y], [points[i].x, points[i].y]], colors[i % colors.length], 9 * (1 - age) + 1);
        line(ctx, [[points[i - 1].x, points[i - 1].y], [points[i].x, points[i].y]], '#ffffff', 3 * (1 - age));
        ctx.globalAlpha = 1;
      }
    }

    return {
      resize,
      event,
      spark(x, y, trail) {
        burst(x, y, trail.colors[Math.floor(Math.random() * trail.colors.length)], 1, { speed: 40, size: 4.5, shape: trail.spark, gravity: 90, life: 0.45 });
      },
      reset() { particles = []; },
      render(state, dt, { scene }) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        if (scene) drawScene(state);
        updateParticles(dt);
        drawHud(state);
      },
    };
  }

  root.RopeDraw = { createFlat, drawCandy, drawBison, drawScenery, ropePoint, LOG_COLOURS, SKIES };
})(typeof self !== 'undefined' ? self : this);
