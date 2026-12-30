/* The page as a whole: every file it loads exists, every internal link leads
   somewhere, and the nav lists each section once. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const all = (text, re) => [...text.matchAll(re)].map((m) => m[1]);
const files = (dir) => fs.readdirSync(path.join(ROOT, dir)).map((f) => path.join(dir, f));

const ids = all(page, /\sid="([^"]+)"/g);

test('every stylesheet and script exists and is loaded once', () => {
  const loaded = [...all(page, /<script src="([^"]+)"/g), ...all(page, /<link rel="stylesheet" href="([^"]+)"/g)];
  assert.deepEqual(loaded.filter((f) => !fs.existsSync(path.join(ROOT, f))), []);
  assert.equal(new Set(loaded).size, loaded.length);
  const present = ['js', 'js/model', 'js/render', 'js/ui', 'css'].flatMap(files).filter((f) => /\.(js|css)$/.test(f));
  assert.deepEqual(present.filter((f) => !loaded.includes(f)), []);
});

test('ids are unique', () => {
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('every internal link has a target', () => {
  const sources = [page, ...['js', 'js/ui', 'js/model', 'js/render'].flatMap(files).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'))];
  const links = sources.flatMap((s) => [...all(s, /href="#([\w-]+)"/g), ...all(s, /href: '#([\w-]+)'/g)]);
  assert.ok(links.length > 60, `${links.length} links`);
  assert.deepEqual([...new Set(links.filter((id) => !ids.includes(id)))], []);
});

test('the page needs nothing from the network', () => {
  assert.deepEqual(all(page, /(?:src|href)="(https?:[^"]+)"/g), []);
});
