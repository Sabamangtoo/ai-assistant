import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from '../scripts/lib/requirements.mjs';

const APP = join(ROOT, 'app');
const read = (p) => readFileSync(join(APP, p), 'utf8');

test('manifest has the fields Chrome needs to offer install', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  for (const k of ['name', 'short_name', 'start_url', 'display', 'icons']) assert.ok(m[k], k);
  assert.ok(['standalone', 'fullscreen', 'minimal-ui'].includes(m.display));
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  for (const i of m.icons) assert.ok(existsSync(join(APP, i.src)), `icon file ${i.src}`);
});

test('icons are valid PNGs with the declared size', () => {
  for (const [file, size] of [['icons/icon-192.png', 192], ['icons/icon-512.png', 512], ['icons/icon-maskable-512.png', 512]]) {
    const buf = readFileSync(join(APP, file));
    assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], file);
    assert.equal(buf.readUInt32BE(16), size); assert.equal(buf.readUInt32BE(20), size);
  }
});

test('service worker is valid classic script and every pre-cached file exists', () => {
  const src = read('sw.js');
  assert.doesNotThrow(() => new vm.Script(src), 'sw.js must parse as a classic (non-module) script');
  const list = src.match(/const SHELL = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  for (const p of list) {
    const file = p === './' ? 'index.html' : p.replace(/^\.\//, '');
    assert.ok(existsSync(join(APP, file)), `pre-cached ${p} exists`);
  }
});

test('every app JS/CSS file is in the service worker cache list (so it works offline)', () => {
  const src = read('sw.js');
  const walk = (dir) => readdirSync(join(APP, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
  for (const f of [...walk('src'), ...walk('styles'), ...walk('config')].filter((p) => /\.(js|css)$/.test(p))) {
    assert.ok(src.includes(`'./${f}'`), `${f} missing from SHELL in sw.js`);
  }
});

test('no secrets or API keys committed in app source', () => {
  const files = ['index.html', 'sw.js', 'src/main.js', 'src/ui/views.js', 'src/core/capabilities.js', 'config/app-config.js'];
  for (const f of files) {
    const s = read(f);
    assert.doesNotMatch(s, /AIza[0-9A-Za-z_-]{30,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|xox[bp]-/, f);
  }
});

test('views never use innerHTML (prevents markup injection)', () => {
  for (const f of ['src/main.js', 'src/ui/views.js']) assert.ok(!/\.(innerHTML|outerHTML)\s*[+]?=|insertAdjacentHTML|document\.write/.test(read(f)), f);
});
