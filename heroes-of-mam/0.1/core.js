(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BorderlandTactics = api;
})(globalThis, function () {
  'use strict';

  const MAP = [
    '###########',
    '#O..G..T..#',
    '#.##.##.###',
    '#..#.#..###',
    '##.#.#.####',
    '##.$...####',
    '###########',
  ];
  const DAILY_MOVES = 5;
  const CACHE_GOLD = 24;
  const RECAP_LIMIT = 12;
  const BOARD = { columns: 7, rows: 5 };
  const TYPES = {
    wardens: { name: 'Wardens', hp: 6, damage: 2, stride: 2, range: 1, cost: 4 },
    slingers: { name: 'Slingers', hp: 4, damage: 2, stride: 2, range: 3, cost: 6 },
  };
  const ENCOUNTERS = {
    G: { name: 'Guard post', wardens: 3, slingers: 2 },
    T: { name: 'Watchtower', wardens: 5, slingers: 3 },
  };
  const TILE_NAMES = {
    '#': 'Ridge', '.': 'Road', O: 'Outpost', G: 'Guard post', T: 'Watchtower', $: 'Gold cache',
  };
  const MAP_DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const HEX_DIRECTIONS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  function createGame() {
    return {
      phase: 'map', x: MAP[1].indexOf('O'), y: 1, day: 1, moves: DAILY_MOVES, gold: 0,
      army: { wardens: 7, slingers: 4 }, collected: new Set(), cleared: new Set(), battle: null,
      battleRecap: null,
    };
  }

  function tileAt(x, y) {
    return Number.isInteger(x) && Number.isInteger(y) ? MAP[y]?.[x] : undefined;
  }

  function mapTileName(game, x, y) {
    const tile = tileAt(x, y);
    if (tile === '$' && game.collected.has(`${x},${y}`)) return 'Empty cache';
    if (tile === 'G' && game.cleared.has(tile)) return 'Cleared guard post';
    if (tile === 'T' && game.cleared.has(tile)) return 'Captured watchtower';
    return TILE_NAMES[tile];
  }

  function mapOptions(game) {
    if (game.phase !== 'map') return { moves: [], atOutpost: false };
    const moves = game.moves > 0 ? MAP_DIRECTIONS
      .map(([dx, dy]) => ({ x: game.x + dx, y: game.y + dy }))
      .filter(({ x, y }) => tileAt(x, y) && tileAt(x, y) !== '#') : [];
    return { moves, atOutpost: tileAt(game.x, game.y) === 'O' };
  }

  function accepted(message) {
    return { ok: true, message };
  }

  function denied(message) {
    return { ok: false, message };
  }

  function recordBattle(game, ...messages) {
    const { entries } = game.battleRecap;
    entries.push(...messages);
    if (entries.length > RECAP_LIMIT) entries.splice(0, entries.length - RECAP_LIMIT);
    return accepted(messages.join(' '));
  }

  function moveHero(game, { x, y }) {
    if (game.moves === 0) return denied('No moves left. End the day to travel again.');
    const tile = tileAt(x, y);
    if (!tile || tile === '#') return denied('The hero cannot enter that tile.');
    if (Math.abs(x - game.x) + Math.abs(y - game.y) !== 1) {
      return denied('Choose a neighboring tile.');
    }

    game.x = x;
    game.y = y;
    game.moves--;
    if (Object.hasOwn(ENCOUNTERS, tile) && !game.cleared.has(tile)) {
      startBattle(game, tile);
      return recordBattle(game, `${TILE_NAMES[tile]}: the guards stand in your way.`);
    }
    const position = `${x},${y}`;
    if (tile === '$' && !game.collected.has(position)) {
      game.collected.add(position);
      game.gold += CACHE_GOLD;
      return accepted(`Found ${CACHE_GOLD} gold. Spend it back at the outpost.`);
    }
    return accepted(`Moved to ${mapTileName(game, x, y).toLowerCase()}.`);
  }

  function recruit(game, type) {
    if (tileAt(game.x, game.y) !== 'O') return denied('Recruit at the outpost.');
    if (!Object.hasOwn(TYPES, type)) return denied('Unknown unit type.');
    const { cost, name } = TYPES[type];
    if (game.gold < cost) return denied(`Recruiting ${name.toLowerCase()} costs ${cost} gold.`);
    game.gold -= cost;
    game.army[type]++;
    return accepted(`${name} increased to ${game.army[type]}.`);
  }

  function makeStack(side, type, count, q, r) {
    return { id: `${side}-${type}`, side, type, hp: count * TYPES[type].hp, q, r };
  }

  function startBattle(game, tile) {
    const guard = ENCOUNTERS[tile];
    const army = game.army;
    const stacks = [
      makeStack('hero', 'wardens', army.wardens, 1, 1),
      makeStack('guard', 'wardens', guard.wardens, 5, 1),
      makeStack('hero', 'slingers', army.slingers, 1, 3),
      makeStack('guard', 'slingers', guard.slingers, 5, 3),
    ].filter(stack => stack.hp > 0);
    const firstHero = stacks.findIndex(stack => stack.side === 'hero');
    game.phase = 'battle';
    game.battle = { tile, stacks, active: firstHero, moved: false };
    game.battleRecap = { tile, entries: [] };
  }

  function stackCount(stack) {
    return Math.ceil(stack.hp / TYPES[stack.type].hp);
  }

  function stackName(stack) {
    return `${stack.side === 'guard' ? 'Guard ' : ''}${TYPES[stack.type].name.toLowerCase()}`;
  }

  function hexDistance(a, b) {
    const q = a.q - b.q;
    const r = a.r - b.r;
    return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  }

  function livingStacks(battle) {
    return battle.stacks.filter(stack => stack.hp > 0);
  }

  function battleTurnOrder(battle, start = battle.active) {
    const { stacks } = battle;
    return stacks.slice(start).concat(stacks.slice(0, start)).filter(stack => stack.hp > 0);
  }

  function reachable(battle, stack) {
    const occupied = new Set(livingStacks(battle).map(({ q, r }) => `${q},${r}`));
    const queue = [{ q: stack.q, r: stack.r, steps: 0 }];
    for (const { q, r, steps } of queue) {
      if (steps === TYPES[stack.type].stride) continue;
      for (const [dq, dr] of HEX_DIRECTIONS) {
        const nextQ = q + dq;
        const nextR = r + dr;
        const key = `${nextQ},${nextR}`;
        if (nextQ < 0 || nextQ >= BOARD.columns || nextR < 0 || nextR >= BOARD.rows ||
            occupied.has(key)) continue;
        occupied.add(key);
        queue.push({ q: nextQ, r: nextR, steps: steps + 1 });
      }
    }
    return queue.slice(1);
  }

  function targetsInRange(battle, attacker) {
    return livingStacks(battle).filter(target =>
      target.side !== attacker.side && hexDistance(attacker, target) <= TYPES[attacker.type].range);
  }

  function battleOptions(game) {
    const { battle } = game;
    if (!battle) return { active: null, moves: [], targets: [] };
    const active = battle.stacks[battle.active];
    return {
      active,
      moves: battle.moved ? [] : reachable(battle, active),
      targets: targetsInRange(battle, active),
    };
  }

  function relocate(stack, { q, r }) {
    stack.q = q;
    stack.r = r;
  }

  function attackOutcome(attacker, target) {
    const damage = Math.min(target.hp, stackCount(attacker) * TYPES[attacker.type].damage);
    const remainingHP = target.hp - damage;
    const losses = stackCount(target) - stackCount({ type: target.type, hp: remainingHP });
    return { damage, losses, remainingHP };
  }

  function strike(attacker, target) {
    const { damage, losses, remainingHP } = attackOutcome(attacker, target);
    target.hp = remainingHP;
    return `${stackName(attacker)} hit ${stackName(target)} for ${damage}` +
      (losses ? ` (${losses} lost).` : '.');
  }

  function advanceBattle(game, messages) {
    const { battle } = game;
    const survivors = battleTurnOrder(battle, battle.active + 1);
    const hero = survivors.some(stack => stack.side === 'hero');
    const guards = survivors.some(stack => stack.side === 'guard');
    if (!hero || !guards) {
      game.army = Object.fromEntries(Object.keys(TYPES).map(type => {
        const stack = survivors.find(unit => unit.side === 'hero' && unit.type === type);
        return [type, stack ? stackCount(stack) : 0];
      }));
      game.battle = null;
      if (!hero) {
        game.phase = 'defeat';
        messages.push('Your army was defeated.');
      } else {
        game.cleared.add(battle.tile);
        game.phase = battle.tile === 'T' ? 'victory' : 'map';
        messages.push(battle.tile === 'T' ? 'The watchtower is yours!' :
          'The guard post is clear. Your surviving army returns to the map.');
      }
      return;
    }
    battle.active = battle.stacks.indexOf(survivors[0]);
    battle.moved = false;
  }

  function playGuards(game, messages) {
    while (game.battle && game.battle.stacks[game.battle.active].side === 'guard') {
      const { battle } = game;
      const { active, moves, targets } = battleOptions(game);
      let inRange = targets;
      let moved = false;
      if (inRange.length === 0 && moves.length > 0) {
        const enemies = livingStacks(battle).filter(stack => stack.side === 'hero');
        const distance = hex => Math.min(...enemies.map(enemy => hexDistance(hex, enemy)));
        const best = moves.reduce((closest, move) => distance(move) < distance(closest) ? move : closest);
        if (distance(best) < distance(active)) {
          relocate(active, best);
          moved = true;
          messages.push(`${stackName(active)} advanced.`);
          inRange = targetsInRange(battle, active);
        }
      }
      if (inRange.length) {
        const target = inRange.reduce((weakest, unit) => unit.hp < weakest.hp ? unit : weakest);
        messages.push(strike(active, target));
      } else if (!moved) {
        messages.push(`${stackName(active)} passed.`);
      }
      advanceBattle(game, messages);
    }
  }

  function playStack(game, action) {
    const { active, moves, targets } = battleOptions(game);
    if (action.type === 'moveStack') {
      if (game.battle.moved) return denied('This stack has already moved. Attack or end its turn.');
      const destination = moves.find(hex => hex.q === action.q && hex.r === action.r);
      if (!destination) return denied("Choose an empty hex within the stack's movement range.");
      relocate(active, destination);
      game.battle.moved = true;
      return recordBattle(game, `${stackName(active)} moved. Attack or end its turn.`);
    }

    const messages = [];
    if (action.type === 'attack') {
      const target = targets.find(unit => unit.id === action.id);
      if (!target) return denied('Choose an enemy stack within attack range.');
      messages.push(strike(active, target));
    } else {
      messages.push(`${stackName(active)} ended its turn.`);
    }
    advanceBattle(game, messages);
    playGuards(game, messages);
    return recordBattle(game, ...messages);
  }

  function dispatch(game, action) {
    if (game.phase === 'map') {
      switch (action.type) {
        case 'moveHero': return moveHero(game, action);
        case 'recruit': return recruit(game, action.unit);
        case 'endDay':
          game.day++;
          game.moves = DAILY_MOVES;
          return accepted(`Day ${game.day}. Movement restored.`);
        default: return denied('That action is not available on the adventure map.');
      }
    }
    if (game.phase === 'battle') {
      if (['moveStack', 'attack', 'pass'].includes(action.type)) return playStack(game, action);
      return denied('Finish the battle before taking adventure actions.');
    }
    return denied('The scenario is over. Restart to play again.');
  }

  return {
    MAP, BOARD, TYPES, ENCOUNTERS, createGame, mapTileName, mapOptions, battleOptions,
    attackOutcome, battleTurnOrder, dispatch, stackCount, stackName,
  };
});
