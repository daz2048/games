(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IslandSkirmish = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WIDTH = 960;
  const HEIGHT = 540;
  const WATER = 500;
  const GRAVITY = 360;
  const DT = 1 / 60;
  const RADIUS = 10;
  const SHOTGUN_RANGE = 200;
  const SHOTGUN_DAMAGE = 35;
  const WIND_ACCELERATION = 20;

  const MAPS = {
    island: [125, 265, 695, 835],
    cliffs: [180, 335, 625, 780],
  };
  const CLIFF_PROFILE = [[36, 405], [86, 360], [140, 281], [210, 281], [250, 340],
    [305, 364], [365, 353], [405, 278], [436, 241], [453, 241]];

  function makeTerrain(map = 'island') {
    if (!Object.hasOwn(MAPS, map)) throw new Error('Unknown battlefield');
    const data = new Uint8Array(WIDTH * HEIGHT);
    if (map === 'cliffs') {
      for (let i = 1; i < CLIFF_PROFILE.length; i++) {
        const [start, high] = CLIFF_PROFILE[i - 1];
        const [end, low] = CLIFF_PROFILE[i];
        for (let x = start; x < end; x++) {
          const top = Math.round(high + (low - high) * (x - start) / (end - start));
          for (let y = top; y < WATER; y++) {
            if (((x - 150) / 67) ** 2 + ((y - 483) / 62) ** 2 < 1) continue;
            data[y * WIDTH + x] = data[y * WIDTH + WIDTH - 1 - x] = 1;
          }
        }
      }
      return data;
    }
    for (let x = 25; x < WIDTH - 25; x++) {
      const top = Math.round(335 + 28 * Math.sin(x / 120) + 10 * Math.sin(x / 38));
      for (let y = top; y < WATER; y++) data[y * WIDTH + x] = 1;
    }
    return data;
  }

  function solid(terrain, x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT && terrain[y * WIDTH + x] === 1;
  }

  function carve(terrain, x, y, radius) {
    const left = Math.max(0, Math.floor(x - radius));
    const right = Math.min(WIDTH - 1, Math.ceil(x + radius));
    const top = Math.max(0, Math.floor(y - radius));
    const bottom = Math.min(HEIGHT - 1, Math.ceil(y + radius));
    for (let py = top; py <= bottom; py++) {
      for (let px = left; px <= right; px++) {
        if ((px - x) ** 2 + (py - y) ** 2 <= radius ** 2) terrain[py * WIDTH + px] = 0;
      }
    }
  }

  function findSpawn(terrain, x) {
    for (let y = 30; y < WATER - 20; y++) {
      if (overlaps(terrain, x, y + 1)) return y;
    }
    throw new Error('No safe spawn at ' + x);
  }

  function createGame(mode, map = 'island') {
    if (mode !== 'local' && mode !== 'computer') throw new Error('Unknown match mode');
    const terrain = makeTerrain(map);
    const characters = MAPS[map].map((x, i) => ({
      id: i, team: i < 2 ? 0 : 1, x, y: findSpawn(terrain, x),
      vx: 0, vy: 0, health: 100, alive: true, grounded: false,
      facing: i < 2 ? 1 : -1,
    }));
    return {
      mode, map, terrain, characters, team: 0, active: 0, next: [1, 2],
      phase: 'active', timer: 45, angle: 45, weapon: 'launcher', wind: randomWind(),
      projectile: null, resolutionTime: 0, stillTime: 0, result: null,
      aiTime: 0, events: [], terrainVersion: 0,
    };
  }

  function randomWind() {
    return Math.floor(Math.random() * 7) - 3;
  }

  function hurt(game, character, amount) {
    const damage = Math.min(character.health, amount);
    if (damage <= 0) return;
    character.health -= damage;
    game.events.push({ type: 'damage', x: character.x, y: character.y, damage });
  }

  function overlaps(terrain, x, y) {
    return solid(terrain, x - 8, y - 9) || solid(terrain, x + 8, y - 9) ||
      solid(terrain, x - 8, y + 9) || solid(terrain, x + 8, y + 9);
  }

  function grounded(terrain, character) {
    return solid(terrain, character.x - 7, character.y + 11) ||
      solid(terrain, character.x + 7, character.y + 11);
  }

  function moveCharacter(game, character, dt) {
    if (!character.alive) return;
    character.vy = Math.min(360, character.vy + GRAVITY * dt);
    const dx = character.vx * dt;
    const horizontalSteps = Math.max(1, Math.ceil(Math.abs(dx)));
    for (let i = 0; i < horizontalSteps; i++) {
      const nx = character.x + dx / horizontalSteps;
      if (nx < 9 || nx > WIDTH - 9) {
        character.vx = 0;
        break;
      }
      if (!overlaps(game.terrain, nx, character.y)) character.x = nx;
      else if (grounded(game.terrain, character) &&
          !overlaps(game.terrain, nx, character.y - 3)) {
        character.x = nx;
        character.y -= 3;
      } else {
        character.vx = 0;
        break;
      }
    }
    const dy = character.vy * dt;
    const verticalSteps = Math.max(1, Math.ceil(Math.abs(dy)));
    character.grounded = false;
    for (let i = 0; i < verticalSteps; i++) {
      const ny = character.y + dy / verticalSteps;
      if (!overlaps(game.terrain, character.x, ny)) character.y = ny;
      else {
        if (character.vy > 220) hurt(game, character, Math.round((character.vy - 220) * 0.22));
        character.grounded = character.vy >= 0;
        character.vy = 0;
        break;
      }
    }
    if (character.grounded) character.vx *= 0.8;
    else character.vx *= 0.995;
    if (Math.abs(character.vx) < 0.1) character.vx = 0;
    if (character.y + RADIUS >= WATER || character.health <= 0) {
      character.health = 0;
      character.alive = false;
      game.events.push('eliminated');
    }
  }

  function newProjectile(character, weapon, angle, power) {
    const radians = angle * Math.PI / 180;
    const speed = 180 + Math.max(0, Math.min(1, power)) * 420;
    const vx = character.facing * Math.cos(radians) * speed;
    const vy = -Math.sin(radians) * speed;
    return {
      x: character.x + character.facing * Math.cos(radians) * 18,
      y: character.y - Math.sin(radians) * 18,
      vx, vy, weapon, owner: character.id, age: 0, fuse: 2.5,
    };
  }

  function projectileStep(game, p, dt) {
    p.age += dt;
    if (p.weapon === 'launcher') p.vx += game.wind * WIND_ACCELERATION * dt;
    p.vy += GRAVITY * dt;
    const dx = p.vx * dt;
    const dy = p.vy * dt;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
    for (let i = 0; i < steps; i++) {
      const nx = p.x + dx / steps;
      const ny = p.y + dy / steps;
      if (nx < 0 || nx >= WIDTH || ny >= WATER || ny < -150) return 'gone';
      const hitCharacter = game.characters.some(c => c.alive &&
        (c.id !== p.owner || p.age > 0.18) && Math.hypot(c.x - nx, c.y - ny) < 11);
      if (hitCharacter) return 'explode';
      if (solid(game.terrain, nx, ny)) {
        if (p.weapon === 'launcher') return 'explode';
        const hitX = solid(game.terrain, nx, p.y);
        const hitY = solid(game.terrain, p.x, ny);
        if (hitX) p.vx *= -0.5;
        if (hitY || !hitX) p.vy *= -0.5;
        p.vx *= 0.8;
        break;
      }
      p.x = nx;
      p.y = ny;
    }
    if (p.weapon === 'grenade' && p.age >= p.fuse) return 'explode';
    if (p.age >= 8) return 'gone';
    return null;
  }

  function explode(game, x, y, radius = 58) {
    carve(game.terrain, x, y, radius);
    game.terrainVersion++;
    for (const c of game.characters) {
      if (!c.alive) continue;
      const dx = c.x - x;
      const dy = c.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius + RADIUS) continue;
      const strength = Math.max(0, 1 - distance / (radius + RADIUS));
      hurt(game, c, Math.round(70 * strength));
      const divisor = distance || 1;
      c.vx += (distance ? dx / divisor : c.facing) * 240 * strength;
      c.vy += (distance ? dy / divisor : -1) * 240 * strength - 85 * strength;
    }
    game.events.push({ type: 'explosion', x, y });
  }

  function finishResolution(game) {
    const surviving = [0, 1].filter(team => game.characters.some(c => c.team === team && c.alive));
    if (surviving.length < 2) {
      game.result = surviving.length ? surviving[0] : 'draw';
      game.phase = 'result';
      return;
    }
    game.team = 1 - game.team;
    const ids = game.team === 0 ? [0, 1] : [2, 3];
    let index = ids.indexOf(game.next[game.team]);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[(index + i) % ids.length];
      if (game.characters[id].alive) {
        game.active = id;
        game.next[game.team] = ids[(ids.indexOf(id) + 1) % ids.length];
        break;
      }
    }
    game.phase = 'active';
    game.timer = 45;
    game.weapon = 'launcher';
    game.angle = 45;
    game.wind = randomWind();
    game.aiTime = 0;
  }

  function endTurn(game) {
    if (game.phase !== 'active') return;
    game.phase = 'settling';
    game.resolutionTime = 0;
    game.stillTime = 0;
  }

  function traceShotgun(game, shooter, angle, facing) {
    const radians = angle * Math.PI / 180;
    const dx = facing * Math.cos(radians);
    const dy = -Math.sin(radians);
    const startX = shooter.x + dx * 12;
    const startY = shooter.y + dy * 12;
    let x = startX;
    let y = startY;
    for (let distance = 0; distance <= SHOTGUN_RANGE; distance++) {
      x = startX + dx * distance;
      y = startY + dy * distance;
      if (x < 0 || x >= WIDTH || y < 0 || y >= WATER || solid(game.terrain, x, y)) break;
      const target = game.characters.find(c =>
        c.alive && c.id !== shooter.id && Math.hypot(c.x - x, c.y - y) < 11);
      if (target) return { startX, startY, x, y, target, dx, dy };
    }
    return { startX, startY, x, y, target: null, dx, dy };
  }

  function fire(game, power) {
    if (game.phase !== 'active' || !game.characters[game.active].alive) return false;
    if (game.weapon === 'shotgun') {
      const shooter = game.characters[game.active];
      const shot = traceShotgun(game, shooter, game.angle, shooter.facing);
      game.events.push('fire', { type: 'shotgun', x: shot.x, y: shot.y,
        startX: shot.startX, startY: shot.startY });
      if (shot.target) {
        hurt(game, shot.target, SHOTGUN_DAMAGE);
        shot.target.vx += shot.dx * 125;
        shot.target.vy += shot.dy * 125 - 35;
      }
      endTurn(game);
      return true;
    }
    game.projectile = newProjectile(game.characters[game.active], game.weapon, game.angle, power);
    game.phase = 'projectile';
    game.events.push('fire');
    return true;
  }

  function chooseShot(game) {
    const shooter = game.characters[game.active];
    for (const target of game.characters) {
      if (!target.alive || target.team === shooter.team) continue;
      const dx = target.x - shooter.x;
      const dy = target.y - shooter.y;
      const angle = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
      if (angle < 5 || angle > 85) continue;
      const facing = Math.sign(dx);
      const shot = traceShotgun(game, shooter, angle, facing);
      if (shot.target === target) return { weapon: 'shotgun', facing, angle, power: 0, score: 1 };
    }
    let best = null;
    for (const facing of [-1, 1]) {
      for (const angle of [15, 25, 35, 45, 55, 65, 75]) {
        for (const power of [0.2, 0.4, 0.6, 0.8, 1]) {
          const p = newProjectile({ ...shooter, facing }, 'launcher', angle, power);
          let outcome = null;
          for (let i = 0; i < 480 && !outcome; i++) outcome = projectileStep(game, p, DT);
          if (outcome !== 'explode') continue;
          let score = 0;
          let closestEnemy = WIDTH;
          for (const c of game.characters) {
            if (!c.alive) continue;
            const distance = Math.hypot(c.x - p.x, c.y - p.y);
            if (c.team !== shooter.team) closestEnemy = Math.min(closestEnemy, distance);
            const effect = Math.max(0, 1 - distance / 68);
            score += effect * (c.team === shooter.team ? -1.5 : 1);
          }
          score += Math.max(0, 1 - closestEnemy / WIDTH) * 0.1;
          if (!best || score > best.score) best = { facing, angle, power, score };
        }
      }
    }
    return best && best.score > 0 ? best : null;
  }

  function step(game, input = {}, dt = DT) {
    if (game.phase === 'result') return;
    if (game.phase === 'active') {
      game.timer = Math.max(0, game.timer - dt);
      const c = game.characters[game.active];
      if (game.mode === 'computer' && game.team === 1) {
        game.aiTime += dt;
        if (game.aiTime >= 1) {
          const shot = chooseShot(game);
          if (shot) {
            c.facing = shot.facing;
            game.weapon = shot.weapon || 'launcher';
            game.angle = Math.max(5, Math.min(85, shot.angle + (Math.random() - 0.5) * 4));
            fire(game, shot.power);
          } else endTurn(game);
        }
      } else {
        const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (direction) {
          c.facing = direction;
          c.vx = direction * 80;
        } else if (c.grounded) c.vx *= 0.7;
        if (input.jump && (c.grounded || (c.vy >= 0 && grounded(game.terrain, c)))) {
          c.vy = -180;
          c.grounded = false;
        }
        game.angle = Math.max(5, Math.min(85, game.angle + ((input.up ? 1 : 0) - (input.down ? 1 : 0)) * 65 * dt));
      }
      if (game.timer <= 0) endTurn(game);
    }
    for (const c of game.characters) moveCharacter(game, c, dt);
    if (game.phase === 'active' && !game.characters[game.active].alive) endTurn(game);
    if (game.phase === 'projectile') {
      const outcome = projectileStep(game, game.projectile, dt);
      if (outcome) {
        if (outcome === 'explode') explode(game, game.projectile.x, game.projectile.y);
        game.projectile = null;
        game.phase = 'settling';
        game.resolutionTime = 0;
        game.stillTime = 0;
      }
    } else if (game.phase === 'settling') {
      game.resolutionTime += dt;
      const moving = game.characters.some(c => c.alive && (Math.abs(c.vx) > 5 || Math.abs(c.vy) > 5));
      game.stillTime = moving ? 0 : game.stillTime + dt;
      if (game.stillTime >= 0.5 || game.resolutionTime >= 6) finishResolution(game);
    }
  }

  return { WIDTH, HEIGHT, WATER, DT, makeTerrain, solid, carve, createGame,
    newProjectile, projectileStep, explode, endTurn, fire, step, chooseShot, finishResolution };
});
