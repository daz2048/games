const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../game-menu-shortcut.js'), 'utf8');

function loadShortcut() {
  class HTMLElement {
    constructor(tag, editable = false) {
      this.tag = tag;
      this.isContentEditable = editable;
    }
    closest(selector) {
      return selector.split(', ').includes(this.tag) ? this : null;
    }
  }
  let keydown;
  let exits = 0;
  vm.runInNewContext(script, {
    HTMLElement,
    document: { querySelector: () => ({ click() { exits++; } }) },
    window: { addEventListener: (name, listener) => { if (name === 'keydown') keydown = listener; } },
  });
  return {
    press(overrides = {}) {
      const event = {
        key: 'h', code: 'KeyH', target: new HTMLElement('button'),
        preventDefault() { this.defaultPrevented = true; },
        stopImmediatePropagation() {},
        ...overrides,
      };
      keydown(event);
      return Boolean(event.defaultPrevented);
    },
    element: (tag, editable) => new HTMLElement(tag, editable),
    exits: () => exits,
  };
}

test('H activates the real menu link even when a button has focus', () => {
  const shortcut = loadShortcut();
  assert.equal(shortcut.press(), true);
  assert.equal(shortcut.exits(), 1);
});

test('typing, browser shortcuts and key repeats do not leave the game', () => {
  const shortcut = loadShortcut();
  for (const overrides of [
    { target: shortcut.element('input') },
    { target: shortcut.element('div', true) },
    { ctrlKey: true },
    { metaKey: true },
    { isComposing: true },
    { repeat: true },
  ]) assert.equal(shortcut.press(overrides), false);
  assert.equal(shortcut.exits(), 0);
});
