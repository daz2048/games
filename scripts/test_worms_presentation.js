const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = require('../worms-0.1/core.js');
const terrainArt = require('../worms-0.1/terrain-art.js');
const camera = require('../worms-0.1/camera.js');

function openFallback(reducedMotion) {
  const elements = new Map();
  const text = [];
  let paintedTerrain = null;
  let frame;
  const context = new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: image => { paintedTerrain = image; },
    measureText: value => ({ width: value.length * 7 }),
    fillText: value => text.push(value),
  }, {
    get(target, property) { return property in target ? target[property] : () => {}; },
  });

  function element(id) {
    if (!elements.has(id)) {
      const listeners = {};
      elements.set(id, {
        id, hidden: id === 'battlefield-3d', value: id === 'map' ? 'island' : '',
        dataset: {}, style: { setProperty() {} }, clientWidth: 960,
        addEventListener(type, handler) { listeners[type] = handler; },
        dispatch(type) { listeners[type](); },
        setAttribute(name, value) { this[name] = value; },
        getContext: () => context,
        focus() {},
      });
    }
    return elements.get(id);
  }
  const weapons = ['launcher', 'grenade', 'shotgun'].map(name => {
    const button = element(name);
    button.dataset.weapon = name;
    return button;
  });
  const motion = { matches: reducedMotion, addEventListener() {} };
  const document = {
    hidden: false,
    getElementById: element,
    createElement: () => element('terrain-canvas'),
    querySelectorAll: selector => selector === '[data-weapon]' ? weapons : [],
    querySelector: () => element('jump'),
    addEventListener() {},
  };
  const window = {
    IslandSkirmish: { ...core, createGame(...args) {
      const game = core.createGame(...args);
      game.wind = -2;
      game.timer = 9;
      return game;
    } },
    WormsTerrainArt: terrainArt,
    WormsCamera: camera,
    matchMedia: () => motion,
    addEventListener() {},
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../worms-0.1/game.js'), 'utf8'), {
    window, document, location: { protocol: 'file:' }, console,
    requestAnimationFrame: callback => { frame = callback; },
  });
  element('local').dispatch('click');
  frame(1000);
  return { element, weapons, text, paintedTerrain };
}

test('offline Canvas fallback renders the battlefield, names and HUD', () => {
  const view = openFallback(false);
  assert.ok(view.paintedTerrain.data.some((value, index) => index % 4 === 3 && value === 255));
  assert.ok(['Pip', 'Pebble', 'Moss', 'Cove'].every(name => view.text.includes(name)));
  assert.equal(view.element('battlefield-3d').hidden, true);
  assert.equal(view.element('wind').textContent, 'Wind: left 2');
  assert.equal(view.element('timer').dataset.urgent, 'true');
  view.weapons[2].dispatch('click');
  assert.equal(view.element('power').textContent, 'Fixed power');
});

test('reduced motion disables the follow camera', () => {
  const view = openFallback(true);
  assert.equal(view.element('camera').disabled, true);
  assert.equal(view.element('camera')['aria-pressed'], 'false');
});
