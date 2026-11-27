import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { createAppServer } from '../scripts/serve.mjs';

let server, port;
before(() => new Promise((r) => { server = createAppServer().listen(0, '127.0.0.1', () => { port = server.address().port; r(); }); }));
after(() => new Promise((r) => server.close(r)));

// Raw request so paths like "/../" are sent as-is (fetch would normalise them).
const get = (path) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
    let body = ''; res.on('data', (d) => { body += d; }); res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
  });
  req.on('error', reject); req.end();
});

test('serves index.html at /', async () => {
  const r = await get('/');
  assert.equal(r.status, 200);
  assert.match(r.type, /text\/html/);
  assert.match(r.body, /<link rel="manifest"/);
});

test('serves manifest, service worker and modules with correct types', async () => {
  assert.match((await get('/manifest.webmanifest')).type, /application\/manifest\+json/);
  assert.match((await get('/sw.js')).type, /text\/javascript/);
  assert.match((await get('/src/main.js')).type, /text\/javascript/);
  assert.match((await get('/icons/icon-192.png')).type, /image\/png/);
});

test('blocks path traversal outside app/', async () => {
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json']) {
    const r = await get(p);
    assert.ok([403, 404].includes(r.status), `${p} -> ${r.status}`);
    assert.doesNotMatch(r.body, /"scripts"/);
  }
});

test('returns 404 for missing files', async () => {
  assert.equal((await get('/nope.js')).status, 404);
});
