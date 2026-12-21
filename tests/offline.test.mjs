// The app only works offline if every file it uses is on sw.js's list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, CATEGORIES } from '../shared/games.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const listed = [...readFileSync(join(root, 'sw.js'), 'utf8').matchAll(/^ {2}'\.\/(.*)',$/gm)].map((m) => m[1]);
const filesIn = (dir) => readdirSync(join(root, dir), { recursive: true })
  .map((f) => join(dir, String(f)))
  .filter((f) => statSync(join(root, f)).isFile());

const appFiles = [
  ...readdirSync(root).filter((f) => /\.(html|css|js|webmanifest)$/.test(f) && f !== 'sw.js'),
  ...['games', 'shared', 'stats', 'settings', 'icons'].flatMap(filesIn),
];

test('every app file is on the offline list', () => {
  assert.deepEqual(appFiles.filter((f) => !listed.includes(f)), []);
});

test('every page is also listed by its folder address', () => {
  const pages = appFiles.filter((f) => f.endsWith('index.html')).map((f) => f.replace(/index\.html$/, ''));
  assert.deepEqual(pages.filter((p) => !listed.includes(p)), []);
});

test('nothing on the offline list is missing or listed twice', () => {
  // One missing file would stop the whole app installing for offline use.
  assert.deepEqual(listed.filter((f) => !existsSync(join(root, f))), []);
  assert.equal(new Set(listed).size, listed.length);
});

test('every file a page or script points to exists', () => {
  const missing = [];
  for (const f of appFiles.filter((x) => /\.(html|js)$/.test(x))) {
    const text = readFileSync(join(root, f), 'utf8');
    const refs = f.endsWith('.html')
      ? [...text.matchAll(/(?:href|src)="([^"#?]+)"/g)]
      : [...text.matchAll(/from '(\.[^']+)'/g)];
    for (const [, ref] of refs) {
      const target = normalize(join(root, dirname(f), ref));
      if (!existsSync(target)) missing.push(`${f} -> ${relative(root, target)}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('the game list matches the games folder', () => {
  assert.deepEqual(GAMES.map((g) => g.id).sort(), readdirSync(join(root, 'games')).sort());
  for (const g of GAMES) assert.ok(CATEGORIES.includes(g.category), g.id);
});

test('updating only clears this app\'s old caches', async () => {
  const handlers = {};
  const deleted = [];
  const cache = readFileSync(join(root, 'sw.js'), 'utf8');
  const current = `gamesapp-${cache.match(/VERSION = '(\w+)'/)[1]}`;
  const caches = { keys: async () => ['gamesapp-v1', current, 'another-site'], delete: async (k) => deleted.push(k) };
  const self = { addEventListener: (type, fn) => { handlers[type] = fn; }, clients: { claim() {} } };
  new Function('self', 'caches', 'Request', cache)(self, caches, class {});
  let done;
  handlers.activate({ waitUntil: (p) => { done = p; } });
  await done;
  assert.deepEqual(deleted, ['gamesapp-v1']);
});
