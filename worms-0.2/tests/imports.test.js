import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildMap, modules, readMap } from '../tools/import-map.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');

function sources() {
  const files = ['main.js'];
  for (const folder of ['sim', 'render', 'ui']) for (const name of readdirSync(join(root, folder))) if (name.endsWith('.js')) files.push(`${folder}/${name}`);
  return files;
}

test('every module is in the import map with a version token, and nothing else is', () => {
  const map = readMap(html);
  assert.ok(map, 'index.html has an import map');
  assert.deepEqual(Object.keys(map).sort(), modules().map(([key]) => key).sort());
  for (const [key, value] of Object.entries(map)) {
    assert.match(value, /^\.\/(sim|render|ui)\/[\w-]+\.js\?v=\d+$/, key);
    assert.ok(existsSync(join(root, value.split('?')[0])), `${key} -> ${value} exists`);
  }
  assert.deepEqual(buildMap(map), map, 'run `npm run importmap` to refresh index.html');
});

test('code imports modules through the map and never by a relative path', () => {
  const map = readMap(html);
  for (const file of sources()) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const [, specifier] of text.matchAll(/(?:from\s+|import\()\s*'([^']+)'/g)) {
      if (specifier.startsWith('#')) assert.ok(map[specifier], `${file}: ${specifier} is not in the import map`);
      else if (specifier.startsWith('.')) {
        assert.equal(file, 'render/three.js', `${file}: relative import ${specifier}`);
        assert.match(specifier, /minecraft\/shared\/vendor\/three\/0\.180\.0\/three\.module\.js$/);
      }
    }
  }
});

test('the page loads its entry module and styles with the same cache token style', () => {
  assert.match(html, /<script type="module" src="main\.js\?v=\d+"><\/script>/);
  assert.match(html, /href="style\.css\?v=\d+"/);
  assert.ok(html.indexOf('type="importmap"') < html.indexOf('type="module"'), 'the import map comes first');
});

test('the simulation never touches the browser or the renderer', () => {
  for (const name of readdirSync(join(root, 'sim'))) {
    const text = readFileSync(join(root, 'sim', name), 'utf8');
    assert.doesNotMatch(text, /\b(window|document)\.[A-Za-z]|\b(localStorage|requestAnimationFrame|navigator)\b/, name);
    assert.doesNotMatch(text, /#render|#ui/, name);
  }
});
