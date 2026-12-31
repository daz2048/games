// Keeps the import map in index.html in step with the modules. Every module gets one `?v=` token that is
// raised whenever its file changes after publication, so browsers never mix old and new files.
//   node tools/import-map.mjs           print the map
//   node tools/import-map.mjs --write   update index.html in place (keeps existing tokens)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = join(root, 'index.html');
const PATTERN = /(<script type="importmap">)([\s\S]*?)(<\/script>)/;

export function modules() {
  const list = [];
  for (const folder of ['sim', 'render', 'ui']) {
    for (const file of readdirSync(join(root, folder)).filter(name => name.endsWith('.js')).sort()) {
      list.push([`#${folder}/${file.slice(0, -3)}`, `./${folder}/${file}`]);
    }
  }
  return list;
}

export function readMap(source) {
  const match = PATTERN.exec(source);
  return match ? JSON.parse(match[2]).imports : null;
}

export function buildMap(existing = {}) {
  const imports = {};
  for (const [key, path] of modules()) {
    const token = /\?v=(\d+)$/.exec(existing[key] ?? '')?.[1] ?? '1';
    imports[key] = `${path}?v=${token}`;
  }
  return imports;
}

if (process.argv[1] && process.argv[1].endsWith('import-map.mjs')) {
  const source = readFileSync(html, 'utf8');
  const map = buildMap(readMap(source) ?? {});
  const text = JSON.stringify({ imports: map }, null, 2).replace(/^/gm, '  ');
  if (process.argv.includes('--write')) {
    writeFileSync(html, source.replace(PATTERN, `$1\n${text}\n  $3`));
    console.log(`Updated ${Object.keys(map).length} entries in index.html`);
  } else console.log(text);
}
