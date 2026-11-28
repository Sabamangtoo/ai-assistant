// Activity log, permissions, tool registry + confirmation gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from '../app/src/data/db.js';
import { createLog, sanitizeEntry } from '../app/src/core/log.js';
import { createPermissions } from '../app/src/core/permissions.js';
import { createToolRegistry, SENSITIVE_CATEGORIES } from '../app/src/core/tools.js';

async function setup({ confirmAnswer = true } = {}) {
  const db = await openDB({ factory: new IDBFactory() });
  const log = createLog(db);
  const permissions = createPermissions(db, log);
  const asked = [];
  const confirm = async (d) => { asked.push(d); return typeof confirmAnswer === 'function' ? confirmAnswer(d) : confirmAnswer; };
  const tools = createToolRegistry({ permissions, log, confirm });
  return { db, log, permissions, tools, asked };
}

// ---------- log ----------
test('log keeps only allowed short fields (no bodies, secrets or health values)', () => {
  const e = sanitizeEntry({ kind: 'action', event: 'sms sent', tool: 'sms.send', body: 'I love you', apiKey: 'AIza123', kg: 80, outcome: 'ok' }, 1);
  assert.deepEqual(Object.keys(e).sort(), ['event', 'kind', 'outcome', 'time', 'tool']);
  assert.doesNotMatch(JSON.stringify(e), /love|AIza|80/);
  assert.equal(sanitizeEntry({ kind: 'weird', event: 'x'.repeat(500) }).event.length, 120);
  assert.equal(sanitizeEntry({ kind: 'weird' }).kind, 'system');
});

test('log lists newest first, exports JSON, and records its own clearing', async () => {
  const { log } = await setup();
  await log.add({ kind: 'action', event: 'first' });
  await log.add({ kind: 'action', event: 'second' });
  assert.deepEqual((await log.list()).map((e) => e.event), ['second', 'first']);
  assert.equal(JSON.parse(await log.exportJSON()).entries.length, 2);
  await log.clear();
  const after = await log.list();
  assert.equal(after.length, 1);
  assert.match(after[0].event, /cleared by user/);
});

test('log is trimmed to the maximum size', async () => {
  const db = await openDB({ factory: new IDBFactory() });
  const log = createLog(db, { maxEntries: 50 });
  for (let i = 0; i < 200; i++) await log.add({ kind: 'action', event: `e${i}` });
  assert.ok((await db.count('log')) <= 150);
  assert.equal((await log.list({ limit: 1 }))[0].event, 'e199');
});

// ---------- permissions ----------
test('permissions: defaults, grant, revoke, persistence, unknown = denied', async () => {
  const { db, log, permissions } = await setup();
  permissions.define({ id: 'contacts.read', label: 'Read contacts', description: 'x' });
  permissions.define({ id: 'log.manage', label: 'Manage log', description: 'x', defaultGranted: true });
  assert.equal(await permissions.isGranted('contacts.read'), false);
  assert.equal(await permissions.isGranted('log.manage'), true);
  assert.equal(await permissions.isGranted('does.not.exist'), false);
  await permissions.grant('contacts.read');
  await permissions.revoke('log.manage');
  const again = createPermissions(db, log); // reload from database
  again.define({ id: 'contacts.read', label: 'Read contacts', description: 'x' });
  again.define({ id: 'log.manage', label: 'Manage log', description: 'x', defaultGranted: true });
  assert.equal(await again.isGranted('contacts.read'), true);
  assert.equal(await again.isGranted('log.manage'), false);
  await assert.rejects(permissions.set('nope', true), /Unknown permission/);
  assert.ok((await log.list()).some((e) => e.event === 'permission revoked'));
});

// ---------- tool registry / confirmation gate ----------
const sendTool = (calls) => ({
  name: 'sms.send', label: 'Send SMS', category: 'send', sensitive: true, permissions: ['sms'],
  describe: (a) => ({ action: 'Send SMS', target: a.to, content: a.text }),
  run: async (a) => { calls.push(a); return 'sent'; },
});

test('registration rules: payments forbidden, sensitive categories enforced, describe required', async () => {
  const { tools } = await setup();
  assert.throws(() => tools.register({ name: 'pay', label: 'Pay', category: 'payment', sensitive: true, describe: () => ({}), run: () => {} }), /never executed/);
  for (const category of SENSITIVE_CATEGORIES) {
    assert.throws(() => tools.register({ name: `t-${category}`, label: 'x', category, run: () => {} }), /must be marked sensitive/);
  }
  assert.throws(() => tools.register({ name: 'x', label: 'x', sensitive: true, run: () => {} }), /describe exactly/);
  assert.throws(() => tools.register({ name: 'x', label: 'x' }), /needs name, label and run/);
});

test('sensitive tool runs only after an explicit yes, showing recipient and full text', async () => {
  const { tools, permissions, asked } = await setup();
  permissions.define({ id: 'sms', label: 'SMS', description: 'x', defaultGranted: true });
  const calls = [];
  tools.register(sendTool(calls));
  const r = await tools.run('sms.send', { to: 'Ali', text: 'Running 10 minutes late' });
  assert.deepEqual(r, { ok: true, result: 'sent' });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].target, 'Ali');
  assert.equal(asked[0].content, 'Running 10 minutes late');
  assert.equal(calls.length, 1);
});

test('declined, truthy-but-not-true, or crashing confirmation never runs the tool', async () => {
  for (const answer of [false, 'yes', 1, {}, () => { throw new Error('dialog crashed'); }]) {
    const { tools, permissions } = await setup({ confirmAnswer: answer });
    permissions.define({ id: 'sms', label: 'SMS', description: 'x', defaultGranted: true });
    const calls = [];
    tools.register(sendTool(calls));
    const r = await tools.run('sms.send', { to: 'Ali', text: 'hi' });
    assert.equal(r.code, 'not-confirmed', String(answer));
    assert.equal(calls.length, 0);
  }
});

test('missing permission blocks the tool before anything is asked or run', async () => {
  const { tools, permissions, asked, log } = await setup();
  permissions.define({ id: 'sms', label: 'SMS', description: 'x' }); // default off
  const calls = [];
  tools.register(sendTool(calls));
  const r = await tools.run('sms.send', { to: 'Ali', text: 'hi' });
  assert.equal(r.code, 'permission-denied');
  assert.match(r.message, /Permission "SMS" is off/);
  assert.equal(asked.length, 0);
  assert.equal(calls.length, 0);
  assert.ok((await log.list()).some((e) => e.code === 'sms' && e.outcome === 'refused'));
});

test('requests from untrusted content (web page / email) always need confirmation', async () => {
  const { tools, asked } = await setup({ confirmAnswer: false });
  const calls = [];
  tools.register({ name: 'note.create', label: 'Create note', run: async () => { calls.push(1); } });
  assert.equal((await tools.run('note.create', {})).ok, true);
  assert.equal(asked.length, 0);
  const r = await tools.run('note.create', {}, { source: 'untrusted' });
  assert.equal(r.code, 'not-confirmed');
  assert.equal(asked[0].untrusted, true);
  assert.equal(calls.length, 1);
});

test('the gate cannot be bypassed: registry frozen, tool definitions frozen, no access to run()', async () => {
  const { tools, permissions } = await setup({ confirmAnswer: false });
  permissions.define({ id: 'sms', label: 'SMS', description: 'x', defaultGranted: true });
  const calls = [];
  tools.register(sendTool(calls));
  assert.ok(Object.isFrozen(tools));
  assert.throws(() => { tools.run = async () => ({ ok: true }); });
  const listed = tools.list()[0];
  assert.equal('run' in listed, false);
  assert.equal('describe' in listed, false);
  assert.equal((await tools.run('sms.send', { to: 'x', text: 'y' })).ok, false);
  assert.equal(calls.length, 0);
});

test('tool errors and unknown tools are reported and logged, not thrown', async () => {
  const { tools, log } = await setup();
  tools.register({ name: 'boom', label: 'Boom', run: async () => { throw new TypeError('bad'); } });
  const r = await tools.run('boom');
  assert.equal(r.code, 'error');
  assert.equal(r.message, 'bad');
  assert.equal((await tools.run('ghost')).code, 'unknown-tool');
  const entries = await log.list();
  assert.ok(entries.some((e) => e.tool === 'boom' && e.code === 'TypeError'));
  assert.ok(entries.some((e) => e.code === 'unknown-tool'));
});

test('the confirm function is required', () => {
  assert.throws(() => createToolRegistry({ permissions: {}, log: {} }), /confirm function is required/);
});
