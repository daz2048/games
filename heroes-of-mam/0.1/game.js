(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const core = globalThis.BorderlandTactics;
  const canvas = byId('board');
  const ctx = canvas.getContext('2d');
  if (!core || !ctx) {
    console.error('Game startup requires the rules script and Canvas 2D.');
    byId('startup-error').hidden = false;
    return;
  }

  const heading = byId('field-title');
  const notice = byId('notice');
  const fieldSummary = byId('summary');
  const legend = byId('legend');
  const destination = byId('destination');
  const target = byId('target');
  const moveButton = byId('move-stack');
  const attackButton = byId('attack');
  const passButton = byId('pass');
  const directions = [
    ['North', 0, -1], ['West', -1, 0], ['East', 1, 0], ['South', 0, 1],
  ];
  const map = { left: 88, top: 26, size: 64 };
  const radius = 44;
  const hexWidth = Math.sqrt(3) * radius;
  const hexes = Array.from({ length: core.BOARD.rows }, (_, r) =>
    Array.from({ length: core.BOARD.columns }, (_, q) => ({
      q, r, x: 135 + hexWidth * (q + r / 2), y: 116 + 1.5 * radius * r,
    }))).flat();
  let game = core.createGame();

  function write(text, x, y, color, size, weight = 600) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function token(x, y, size, fill, outline) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawMap(moves) {
    ctx.fillStyle = '#14251e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const colors = { '#': '#354a3b', '.': '#526344', O: '#61593f', G: '#644939', T: '#654b38', $: '#635939' };
    core.MAP.forEach((row, y) => [...row].forEach((tile, x) => {
      const px = map.left + x * map.size;
      const py = map.top + y * map.size;
      const cx = px + map.size / 2;
      const cy = py + map.size / 2;
      ctx.fillStyle = colors[tile];
      ctx.fillRect(px + 1, py + 1, map.size - 2, map.size - 2);
      if (tile === '#') {
        ctx.fillStyle = '#516551';
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 52);
        ctx.lineTo(px + 27, py + 16 + (x + y) % 3 * 4);
        ctx.lineTo(px + 37, py + 35);
        ctx.lineTo(px + 46, py + 26);
        ctx.lineTo(px + 56, py + 52);
        ctx.closePath();
        ctx.fill();
      } else if (tile !== '.') {
        const spent = game.cleared.has(tile) || game.collected.has(`${x},${y}`);
        write(spent ? '-' : tile, cx, cy, spent ? '#cad0b7' : '#ffe3a0', 25);
      }
      if (moves.some(move => move.x === x && move.y === y)) {
        ctx.strokeStyle = '#f3d287';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 5, py + 5, map.size - 10, map.size - 10);
      }
      if (x === game.x && y === game.y) {
        token(cx, cy, 20, '#204c43', '#f3d287');
        write('H', cx, cy, '#fff3d1', 19);
      }
    }));
  }

  function pathHex(x, y) {
    ctx.beginPath();
    for (let corner = 0; corner < 6; corner++) {
      const angle = (corner * 60 - 90) * Math.PI / 180;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (corner === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function hexLabel({ q, r }) {
    return `${String.fromCharCode(65 + q)}${r + 1}`;
  }

  function drawBattle({ active, moves, targets }) {
    ctx.fillStyle = '#172620';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const units = game.battle.stacks.filter(stack => stack.hp > 0);
    for (const hex of hexes) {
      const { x, y, q, r } = hex;
      const move = moves.some(cell => cell.q === q && cell.r === r);
      const unit = units.find(stack => stack.q === q && stack.r === r);
      const attack = targets.includes(unit);
      pathHex(x, y);
      ctx.fillStyle = move ? '#526044' : (q + r) % 2 ? '#2b4035' : '#304739';
      ctx.fill();
      ctx.strokeStyle = '#6a7c60';
      ctx.lineWidth = 2;
      ctx.stroke();
      write(hexLabel(hex), x, y - 27, move ? '#fff3c8' : '#bdcbb6', 12);
      if (move) token(x, y + 6, 4, '#f3d287', '#f3d287');
      if (!unit) continue;
      const outline = unit === active ? '#f3d287' : attack ? '#ffae8b' : '#b7c8ba';
      token(x, y + 7, 23, unit.side === 'hero' ? '#205953' : '#753d30', outline);
      write(`${unit.type[0].toUpperCase()}${core.stackCount(unit)}`, x, y + 7, '#fff4db', 16);
    }
  }

  function setChoices(select, button, prompt, entries) {
    select.replaceChildren(new Option(prompt, ''), ...entries.map(([value, label]) => new Option(label, value)));
    select.selectedIndex = 0;
    select.disabled = entries.length === 0;
    button.disabled = true;
  }

  function listItem(text) {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }

  function renderMap() {
    const { moves, atOutpost } = core.mapOptions(game);
    drawMap(moves);
    heading.textContent = 'Adventure map';
    fieldSummary.textContent = `Day ${game.day} / ${game.moves} moves left / ${game.gold} gold`;
    const location = core.mapTileName(game, game.x, game.y);
    legend.textContent = `At: ${location}. H Hero / O Outpost / G Guard post / T Watchtower / $ Gold cache`;
    for (const [name, dx, dy] of directions) {
      const x = game.x + dx;
      const y = game.y + dy;
      const tile = core.mapTileName(game, x, y);
      const button = byId(name.toLowerCase());
      button.textContent = `${name}: ${tile || 'off the map'}`;
      button.disabled = !moves.some(move => move.x === x && move.y === y);
    }
    for (const [type, { name, cost }] of Object.entries(core.TYPES)) {
      const button = byId(`hire-${type}`);
      button.textContent = `${name} (${cost} gold)`;
      button.disabled = !atOutpost || game.gold < cost;
    }
  }

  function renderBattle() {
    const options = core.battleOptions(game);
    const { active, moves, targets } = options;
    drawBattle(options);
    heading.textContent = core.ENCOUNTERS[game.battle.tile].name;
    fieldSummary.textContent = 'Battle / Your turn';
    legend.textContent = 'Gold ring: active stack. Dots: possible moves. Coral ring: in attack range.';
    const { name, range, stride } = core.TYPES[active.type];
    byId('active-stack').textContent = `${name} at ${hexLabel(active)} / ` +
      `${game.battle.moved ? 'Already moved' : `Move up to ${stride}`} / Range ${range}`;
    byId('turn-order').replaceChildren(...core.battleTurnOrder(game.battle).map(unit => {
      const current = unit === active;
      const side = unit.side === 'hero' ? 'Your' : 'Guard';
      const name = core.TYPES[unit.type].name.toLowerCase();
      const item = listItem(`${current ? 'Now: ' : ''}${side} ${name} at ${hexLabel(unit)} (${core.stackCount(unit)})`);
      if (current) item.setAttribute('aria-current', 'step');
      return item;
    }));
    setChoices(destination, moveButton, moves.length ? 'Choose a hex' : 'No moves available',
      moves.map(hex => [`${hex.q},${hex.r}`, hexLabel(hex)]));
    setChoices(target, attackButton, targets.length ? 'Choose a target' : 'No enemies in range',
      targets.map(unit => [unit.id, `${core.stackName(unit)} (${hexLabel(unit)})`]));
    const forecast = byId('attack-forecast');
    forecast.hidden = targets.length === 0;
    forecast.querySelector('ul').replaceChildren(...targets.map(unit => {
      const { damage, losses, remainingHP } = core.attackOutcome(active, unit);
      const casualties = `${losses} ${losses === 1 ? 'unit' : 'units'} lost`;
      const remaining = remainingHP > 0 ? `${remainingHP} HP left` : 'stack defeated';
      return listItem(`${core.stackName(unit)} (${hexLabel(unit)}): ${damage} damage, ${casualties}, ${remaining}.`);
    }));
  }

  function renderBattleRecap() {
    const recap = byId('battle-recap');
    const { battleRecap } = game;
    recap.hidden = !battleRecap;
    if (!battleRecap) recap.open = false;
    else byId('battle-recap-title').textContent = `Battle recap: ${core.ENCOUNTERS[battleRecap.tile].name}`;
    byId('battle-events').replaceChildren(...(battleRecap ? battleRecap.entries.map(listItem) : []));
  }

  function partyText() {
    const stacks = game.battle?.stacks;
    return Object.entries(core.TYPES).map(([type, { name }]) => {
      if (!stacks) return `${name}: ${game.army[type]}`;
      const stack = stacks.find(unit => unit.type === type && unit.side === 'hero');
      return `${name}: ${stack ? core.stackCount(stack) : 0}`;
    }).join(' / ');
  }

  function render() {
    const onMap = game.phase === 'map';
    const inBattle = game.phase === 'battle';
    byId('map-controls').hidden = !onMap;
    byId('battle-controls').hidden = !inBattle;
    const result = byId('result');
    result.hidden = onMap || inBattle;
    byId('army').textContent = partyText();
    renderBattleRecap();
    if (onMap) renderMap();
    else if (inBattle) renderBattle();
    else {
      drawMap([]);
      const won = game.phase === 'victory';
      heading.textContent = won ? 'Watchtower captured' : 'Expedition defeated';
      fieldSummary.textContent = `Day ${game.day} / ${game.gold} gold`;
      legend.textContent = won ? 'Your banner flies over the borderland.' : 'No members of the army survived.';
      result.textContent = won ? 'Victory! The watchtower is yours.' : 'Defeat. Restart to try another route.';
    }
  }

  function report(message, ok) {
    notice.dataset.error = String(!ok);
    notice.textContent = message;
  }

  function act(action) {
    const phase = game.phase;
    const focus = document.activeElement;
    const { ok, message } = core.dispatch(game, action);
    report(message, ok);
    if (!ok) return;
    render();
    if (game.phase !== phase) heading.focus();
    else if (game.phase === 'battle' && (focus === moveButton || focus === attackButton)) {
      (focus === moveButton && !target.disabled ? target : !destination.disabled ? destination : passButton).focus();
    } else if (focus.disabled) {
      const next = focus.closest('section')?.querySelector('button:enabled');
      (next || byId('restart')).focus();
    }
  }

  for (const [name, dx, dy] of directions) {
    byId(name.toLowerCase()).addEventListener('click', () =>
      act({ type: 'moveHero', x: game.x + dx, y: game.y + dy }));
  }
  for (const unit of Object.keys(core.TYPES)) {
    byId(`hire-${unit}`).addEventListener('click', () => act({ type: 'recruit', unit }));
  }
  byId('end-day').addEventListener('click', () => act({ type: 'endDay' }));
  passButton.addEventListener('click', () => act({ type: 'pass' }));
  destination.addEventListener('change', () => { moveButton.disabled = !destination.value; });
  target.addEventListener('change', () => { attackButton.disabled = !target.value; });
  moveButton.addEventListener('click', () => {
    const [q, r] = destination.value.split(',').map(Number);
    act({ type: 'moveStack', q, r });
  });
  attackButton.addEventListener('click', () => act({ type: 'attack', id: target.value }));
  byId('restart').addEventListener('click', () => {
    game = core.createGame();
    render();
    heading.focus();
    report('Expedition restarted. Recruit an army and capture the watchtower.', true);
  });
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top - canvas.clientTop) * canvas.height / canvas.clientHeight;
    if (game.phase === 'map') {
      act({ type: 'moveHero', x: Math.floor((x - map.left) / map.size), y: Math.floor((y - map.top) / map.size) });
    } else if (game.phase === 'battle') {
      const hex = hexes.find(cell => {
        const dx = Math.abs(x - cell.x);
        return dx <= hexWidth / 2 && Math.abs(y - cell.y) <= radius - dx / Math.sqrt(3);
      });
      if (!hex) {
        report('Choose a hex on the battlefield.', false);
        return;
      }
      const unit = game.battle.stacks.find(stack => stack.hp > 0 && stack.q === hex.q && stack.r === hex.r);
      act(unit?.side === 'guard' ? { type: 'attack', id: unit.id } : { type: 'moveStack', q: hex.q, r: hex.r });
    }
  });

  render();
  report('Capture the watchtower. Head east for the direct route or south for the gold cache.', true);
  byId('game').hidden = false;
})();
