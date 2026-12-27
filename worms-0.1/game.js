(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  window.addEventListener('error', () => { $('error').hidden = false; });
  const core = window.IslandSkirmish;
  if (!core) {
    $('error').hidden = false;
    throw new Error('Worms Armageddon 1999 game engine failed to load');
  }
  const canvas = $('battlefield');
  const ctx = canvas.getContext('2d');
  const canvas3d = $('battlefield-3d');
  const idleTerrain = core.makeTerrain();
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = core.WIDTH;
  terrainCanvas.height = core.HEIGHT;
  const terrainContext = terrainCanvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hold = { left: false, right: false, up: false, down: false, jump: false };
  const characterNames = ['Pip', 'Pebble', 'Moss', 'Cove'];
  let game = null;
  let paused = false;
  let sound = false;
  let audio = null;
  let charge = null;
  let lastTime = 0;
  let accumulator = 0;
  let terrainVersion = -1;
  let particles = [];
  let impact = null;
  let follow = false;
  const camera = { x: 0, y: 0, zoom: 1 };
  let lastAnnouncement = '';
  let view3d = null;
  let labelScale = 1;

  function sizeLabels(width) {
    labelScale = Math.max(1, 740 / (width || core.WIDTH));
  }

  sizeLabels(canvas.clientWidth);
  if ('ResizeObserver' in window) {
    new ResizeObserver(([entry]) => sizeLabels(entry.contentRect.width)).observe(canvas);
  }

  function fallback(reason) {
    console.warn('3D graphics unavailable; continuing in 2D.', reason);
    canvas3d.hidden = true;
    view3d?.dispose();
    view3d = null;
  }

  if (location.protocol !== 'file:') {
    canvas3d.addEventListener('webglcontextlost', event => fallback(event.type), { once: true });
    import('./view3d.js').then(({ createView }) => {
      view3d = createView(canvas3d, core);
    }).catch(fallback);
  }

  function tone(frequency, length) {
    if (!sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(soundUnavailable);
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.06, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + length);
    } catch (error) {
      soundUnavailable(error);
    }
  }

  function soundUnavailable(error) {
    console.error('Audio unavailable:', error);
    sound = false;
    $('sound').textContent = 'Sound unavailable';
    $('sound').setAttribute('aria-pressed', 'false');
    $('announcement').textContent = 'Sound is unavailable in this browser.';
  }

  function clearInput() {
    Object.keys(hold).forEach(key => { hold[key] = false; });
    charge = null;
  }

  function humanTurn() {
    return game && !paused && game.phase === 'active' &&
      !(game.mode === 'computer' && game.team === 1);
  }

  function showPanel(name) {
    $('overlay').hidden = !name;
    $('menu').hidden = name !== 'menu';
    $('paused-panel').hidden = name !== 'paused';
    $('result-panel').hidden = name !== 'result';
  }

  function start(mode, map = $('map').value) {
    game = core.createGame(mode, map);
    paused = false;
    particles = [];
    impact = null;
    Object.assign(camera, { x: 0, y: 0, zoom: 1 });
    terrainVersion = -1;
    accumulator = 0;
    clearInput();
    showPanel(null);
    $('pause').disabled = false;
    $('restart').disabled = false;
    $('team-health').hidden = false;
    $('pause').textContent = 'Pause';
    lastAnnouncement = '';
    updateHud();
  }

  function togglePause(force) {
    if (!game || game.phase === 'result') return;
    const shouldPause = typeof force === 'boolean' ? force : !paused;
    if (paused === shouldPause) return;
    paused = shouldPause;
    clearInput();
    accumulator = 0;
    $('pause').textContent = paused ? 'Resume' : 'Pause';
    showPanel(paused ? 'paused' : null);
    if (paused) $('resume').focus();
    else $('pause').focus();
  }

  function selectWeapon(weapon) {
    if (!humanTurn() || charge !== null) return;
    game.weapon = weapon;
    updateHud();
  }

  function beginCharge() {
    if (humanTurn() && charge === null) charge = 0;
  }

  function releaseCharge() {
    if (charge === null) return;
    if (humanTurn()) core.fire(game, charge);
    clearInput();
  }

  function updateHud() {
    if (!game) return;
    const label = game.team === 0 ? 'Coral team' : 'Teal team';
    const status = game.phase === 'active' ? `${label}${game.mode === 'computer' && game.team === 1 ? ' · computer' : ''}` :
      game.phase === 'result' ? 'Match complete' : 'Battlefield settling';
    $('turn').textContent = status;
    $('timer').textContent = `${Math.ceil(game.timer)} s`;
    $('timer').dataset.urgent = String(game.phase === 'active' && game.timer <= 10);
    $('weapon').textContent = { launcher: 'Launcher', grenade: 'Grenade', shotgun: 'Shotgun' }[game.weapon];
    $('power').textContent = game.weapon === 'shotgun' ? 'Fixed power' : `Power: ${Math.round((charge || 0) * 100)}%`;
    $('power').style.setProperty('--charge', `${game.weapon === 'shotgun' ? 0 : Math.round((charge || 0) * 100)}%`);
    const direction = game.wind === 0 ? 'calm' : game.wind < 0 ? 'left' : 'right';
    const wind = direction === 'calm' ? direction : `${direction} ${Math.abs(game.wind)}`;
    $('wind').textContent = `Wind: ${wind}`;
    $('wind').dataset.direction = direction;
    for (const [team, name] of ['coral', 'teal'].entries()) {
      const health = game.characters.reduce((sum, c) => sum + (c.team === team && c.alive ? c.health : 0), 0);
      $(name + '-health').value = health;
      $(name + '-total').textContent = health;
    }
    document.querySelectorAll('[data-weapon]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.weapon === game.weapon));
    });
    const activeName = game.phase === 'active' ? `, ${characterNames[game.active]}` : '';
    const announcement = `${status}${activeName}, ${game.weapon}, wind ${wind}`;
    if (announcement !== lastAnnouncement) {
      $('announcement').textContent = announcement;
      lastAnnouncement = announcement;
    }
  }

  function drawTerrain() {
    if (terrainVersion === game.terrainVersion) return;
    const image = terrainContext.createImageData(core.WIDTH, core.HEIGHT);
    window.WormsTerrainArt.paint(game.terrain, core.WIDTH, core.HEIGHT, core.WATER, image.data);
    terrainContext.putImageData(image, 0, 0);
    terrainVersion = game.terrainVersion;
  }

  function background() {
    const sky = ctx.createLinearGradient(0, 0, 0, core.HEIGHT);
    sky.addColorStop(0, '#151c35');
    sky.addColorStop(1, '#795b68');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, core.WIDTH, core.HEIGHT);
    ctx.fillStyle = '#f9c995';
    ctx.beginPath(); ctx.arc(740, 155, 57, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d7dbe0aa';
    for (let i = 0; i < 24; i++) {
      const x = (i * 137 + 37) % core.WIDTH;
      const y = 28 + (i * 73) % 210;
      ctx.fillRect(x, y, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
    }
    ctx.fillStyle = '#3f4054';
    ctx.beginPath(); ctx.moveTo(0, 340);
    ctx.quadraticCurveTo(160, 190, 310, 340);
    ctx.quadraticCurveTo(530, 170, 710, 340);
    ctx.quadraticCurveTo(850, 240, 960, 330);
    ctx.lineTo(960, 500); ctx.lineTo(0, 500); ctx.fill();
    ctx.fillStyle = '#2c3445';
    ctx.beginPath(); ctx.moveTo(0, 410);
    ctx.quadraticCurveTo(130, 270, 245, 410);
    ctx.quadraticCurveTo(440, 290, 565, 410);
    ctx.quadraticCurveTo(770, 250, 960, 400);
    ctx.lineTo(960, 500); ctx.lineTo(0, 500); ctx.fill();
  }

  function drawCharacter(c, use3d) {
    if (!c.alive) return;
    if (!use3d) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.facing, 1);
      ctx.fillStyle = '#463b37';
      ctx.beginPath(); ctx.ellipse(0, 10, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.team === 0 ? '#f07865' : '#41b6a7';
      ctx.strokeStyle = '#2c4951';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 7); ctx.quadraticCurveTo(-5, 11, -3, 5);
      ctx.quadraticCurveTo(-7, -3, -3, -9); ctx.quadraticCurveTo(0, -16, 7, -13);
      ctx.quadraticCurveTo(13, -10, 10, -3); ctx.quadraticCurveTo(7, 0, 8, 5);
      ctx.quadraticCurveTo(8, 12, -3, 11); ctx.quadraticCurveTo(-10, 12, -12, 7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c.team === 0 ? '#ae4a43' : '#267e78';
      ctx.beginPath(); ctx.ellipse(1, -14, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath(); ctx.ellipse(6, -8, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#273940';
      ctx.beginPath(); ctx.arc(7, -8, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const color = c.team === 0 ? '#ff9d86' : '#82e0cf';
    ctx.save();
    ctx.translate(c.x, c.y - 21);
    ctx.scale(labelScale, labelScale);
    ctx.font = 'bold 12px system-ui';
    const name = characterNames[c.id];
    const width = Math.max(38, Math.ceil(ctx.measureText(name).width) + 10);
    ctx.fillStyle = '#101522';
    ctx.fillRect(-width / 2, -32, width, 18);
    ctx.fillRect(-17, -14, 34, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(-width / 2, -32, width, 18);
    ctx.strokeRect(-17, -14, 34, 14);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(name, 0, -19);
    ctx.fillText(String(Math.max(0, c.health)), 0, -3);
    ctx.restore();
  }

  function updateCamera(elapsed) {
    if (!follow || !game || reducedMotion.matches || game.phase === 'result') {
      Object.assign(camera, { x: 0, y: 0, zoom: 1 });
      return;
    }
    if (paused) return;
    const subject = game.projectile || (game.phase === 'settling' && impact) || game.characters[game.active];
    const zoom = game.projectile ? 1.4 : 1.6;
    window.WormsCamera.follow(camera, subject, core.WIDTH, core.HEIGHT, elapsed, zoom);
  }

  function draw(elapsed) {
    updateCamera(elapsed);
    if (view3d) {
      try {
        view3d.render(game, idleTerrain, paused || reducedMotion.matches ? 0 : elapsed, camera);
        canvas3d.hidden = false;
      } catch (error) {
        fallback(error);
      }
    }
    const use3d = Boolean(view3d);
    ctx.clearRect(0, 0, core.WIDTH, core.HEIGHT);
    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
    if (!use3d) background();
    if (!game) {
      ctx.restore();
      return;
    }
    if (!use3d) {
      drawTerrain();
      ctx.drawImage(terrainCanvas, 0, 0);
      ctx.fillStyle = '#2789a4';
      ctx.fillRect(0, core.WATER, core.WIDTH, core.HEIGHT - core.WATER);
      ctx.strokeStyle = '#b7edeb';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, core.WATER); ctx.lineTo(core.WIDTH, core.WATER); ctx.stroke();
    }
    for (const c of game.characters) drawCharacter(c, use3d);
    if (game.phase === 'active') {
      const c = game.characters[game.active];
      if (c.alive) {
        const angle = game.angle * Math.PI / 180;
        const x = c.x + c.facing * Math.cos(angle) * 40;
        const y = c.y - Math.sin(angle) * 40;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y);
        ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9);
        ctx.strokeStyle = '#171822'; ctx.lineWidth = 4; ctx.stroke();
        ctx.strokeStyle = '#ffe192'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = c.team === 0 ? '#ff9d86' : '#82e0cf';
        const marker = c.y - 25 - 32 * labelScale;
        ctx.beginPath();
        ctx.moveTo(c.x, marker); ctx.lineTo(c.x - 7, marker - 11); ctx.lineTo(c.x + 7, marker - 11);
        ctx.closePath();
        ctx.strokeStyle = '#171822'; ctx.stroke(); ctx.fill();
      }
    }
    if (game.projectile && !use3d) {
      ctx.fillStyle = game.projectile.weapon === 'grenade' ? '#3d5243' : '#f76c3d';
      ctx.beginPath(); ctx.arc(game.projectile.x, game.projectile.y, 5, 0, Math.PI * 2); ctx.fill();
    }
    for (const p of particles) {
      const progress = 1 - p.life;
      ctx.save();
      ctx.globalAlpha = p.life;
      if (p.type === 'shotgun') {
        ctx.strokeStyle = '#fff0a5';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.startX, p.startY); ctx.lineTo(p.x, p.y); ctx.stroke();
      } else if (p.type === 'damage') {
        ctx.font = `bold ${17 * labelScale}px system-ui`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#151725';
        ctx.fillStyle = '#ffe192';
        const y = p.y - 28 - 38 * labelScale - progress * 24;
        ctx.strokeText(`-${p.damage}`, p.x, y);
        ctx.fillText(`-${p.damage}`, p.x, y);
      } else {
        ctx.strokeStyle = '#ffe38c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, progress * 55 + 8, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6;
          const travel = progress * (28 + (i % 5) * 13);
          ctx.fillStyle = i % 3 === 0 ? '#9ba8bd' : '#ffc072';
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(angle) * travel, p.y + Math.sin(angle) * travel + progress ** 2 * 24,
            (i % 3 === 0 ? 5 : 2) * (1 + progress), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function processEvents() {
    for (const event of game.events.splice(0)) {
      if (event === 'fire') {
        impact = null;
        tone(420, 0.1);
      }
      else if (event === 'eliminated') tone(180, 0.2);
      else if (event.type === 'shotgun') {
        impact = event;
        if (!reducedMotion.matches) particles.push({ ...event, life: 1 });
      }
      else if (event.type === 'explosion') {
        impact = event;
        tone(90, 0.25);
        if (!reducedMotion.matches) particles.push({ ...event, life: 1 });
      } else if (event.type === 'damage' && !reducedMotion.matches) particles.push({ ...event, life: 1 });
    }
  }

  function frame(time) {
    const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
    lastTime = time;
    if (game && !paused && !document.hidden) {
      accumulator += elapsed;
      while (accumulator >= core.DT) {
        if (charge !== null && game.weapon !== 'shotgun') charge = Math.min(1, charge + core.DT / 1.5);
        const previousTurn = `${game.phase}:${game.active}`;
        core.step(game, hold);
        if (`${game.phase}:${game.active}` !== previousTurn) {
          clearInput();
          if (game.phase === 'active') impact = null;
        }
        hold.jump = false;
        accumulator -= core.DT;
      }
      processEvents();
      particles.forEach(p => { p.life -= elapsed * (p.type === 'damage' ? 0.9 : 2); });
      particles = particles.filter(p => p.life > 0);
      if (game.phase === 'result' && $('result-panel').hidden) {
        clearInput();
        $('result-title').textContent = game.result === 'draw' ? 'It’s a draw!' :
          `${game.result === 0 ? 'Coral' : 'Teal'} team wins!`;
        showPanel('result');
        $('result-title').focus();
      }
      updateHud();
    }
    if (!document.hidden) draw(elapsed);
    requestAnimationFrame(frame);
  }

  $('local').addEventListener('click', () => start('local'));
  $('computer').addEventListener('click', () => start('computer'));
  $('restart').addEventListener('click', () => { if (game) start(game.mode, game.map); });
  $('again').addEventListener('click', () => start(game.mode, game.map));
  $('menu-button').addEventListener('click', () => {
    game = null; clearInput(); $('pause').disabled = true; $('restart').disabled = true;
    $('team-health').hidden = true;
    showPanel('menu'); $('local').focus();
  });
  $('pause').addEventListener('click', () => togglePause());
  $('resume').addEventListener('click', () => togglePause(false));
  const cameraButton = $('camera');
  function updateCameraButton() {
    const active = follow && !reducedMotion.matches;
    cameraButton.textContent = `Camera: ${active ? 'follow' : 'map'}`;
    cameraButton.setAttribute('aria-pressed', String(active));
    cameraButton.disabled = reducedMotion.matches;
    cameraButton.title = reducedMotion.matches ? 'Follow camera is disabled by reduced motion' : '';
  }
  cameraButton.addEventListener('click', () => {
    follow = !follow;
    updateCameraButton();
  });
  reducedMotion.addEventListener('change', updateCameraButton);
  updateCameraButton();
  $('sound').addEventListener('click', () => {
    sound = !sound;
    $('sound').textContent = `Sound: ${sound ? 'on' : 'off'}`;
    $('sound').setAttribute('aria-pressed', String(sound));
    if (sound) tone(440, 0.06);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(true); });
  window.addEventListener('blur', () => { if (game && !paused) togglePause(true); });

  document.addEventListener('keydown', event => {
    if (event.target instanceof HTMLElement && event.target.closest('select')) return;
    if (event.key.toLowerCase() === 'p' && game && !event.repeat) { togglePause(); return; }
    if (!humanTurn()) return;
    const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    if (keys[event.key]) { event.preventDefault(); hold[keys[event.key]] = true; }
    else if (event.key.toLowerCase() === 'w' && !event.repeat) hold.jump = true;
    else if (event.key === '1') selectWeapon('launcher');
    else if (event.key === '2') selectWeapon('grenade');
    else if (event.key === '3') selectWeapon('shotgun');
    else if (event.code === 'Space') { event.preventDefault(); beginCharge(); }
  });
  document.addEventListener('keyup', event => {
    const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    if (keys[event.key]) hold[keys[event.key]] = false;
    if (event.code === 'Space' && charge !== null) { event.preventDefault(); releaseCharge(); }
  });

  document.querySelectorAll('[data-hold]').forEach(button => {
    const key = button.dataset.hold;
    button.addEventListener('pointerdown', event => {
      event.preventDefault(); button.setPointerCapture(event.pointerId);
      if (humanTurn()) hold[key] = true;
    });
    const release = () => { hold[key] = false; };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });
  document.querySelectorAll('[data-weapon]').forEach(button =>
    button.addEventListener('click', () => selectWeapon(button.dataset.weapon)));
  document.querySelector('[data-action="jump"]').addEventListener('click', () => { if (humanTurn()) hold.jump = true; });
  $('fire').addEventListener('pointerdown', event => {
    event.preventDefault(); $('fire').setPointerCapture(event.pointerId); beginCharge();
  });
  $('fire').addEventListener('pointerup', releaseCharge);
  $('fire').addEventListener('pointercancel', () => { charge = null; });
  $('fire').addEventListener('lostpointercapture', () => { charge = null; });
  requestAnimationFrame(frame);
})();
