// Data layer: database, encryption, vault, repository. Uses fake-indexeddb (test-only) in place of the browser database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { openDB, DB_VERSION } from '../app/src/data/db.js';
import { encryptJSON, decryptJSON, generateDataKey, deriveKek, isEncrypted, randomBytes } from '../app/src/data/crypto.js';
import { Vault, VaultLockedError, WrongPassphraseError } from '../app/src/data/vault.js';
import { createRepository, mustEncrypt } from '../app/src/data/repository.js';

const FAST = 1000; // PBKDF2 iterations for tests only (the app uses 600,000)
const fresh = async () => {
  const factory = new IDBFactory();
  const db = await openDB({ factory });
  const vault = new Vault(db, { iterations: FAST });
  return { factory, db, vault, repo: createRepository(db, vault) };
};

test('database opens at the current schema version with all stores', async () => {
  const { db } = await fresh();
  assert.equal(db.version, DB_VERSION);
  assert.deepEqual(db.stores().sort(), ['log', 'records', 'settings']);
});

test('records persist after the database is closed and reopened', async () => {
  const factory = new IDBFactory();
  let db = await openDB({ factory });
  const repo = createRepository(db, new Vault(db, { iterations: FAST }));
  const rec = await repo.create({ type: 'task', domain: 'business', body: { title: 'Call supplier' } });
  db.close();
  db = await openDB({ factory });
  const again = await createRepository(db, new Vault(db, { iterations: FAST })).get(rec.id);
  assert.equal(again.body.title, 'Call supplier');
});

test('migrations run in order when upgrading an old database (v1 -> v2)', async () => {
  const factory = new IDBFactory();
  const v1 = [(d) => d.createObjectStore('records', { keyPath: 'id' })];
  const db1 = await openDB({ factory, migrations: v1 });
  await db1.put('records', { id: 'keep-me', type: 'note' });
  db1.close();
  const v2 = [...v1, (d) => d.createObjectStore('extra', { keyPath: 'k' })];
  const db2 = await openDB({ factory, migrations: v2 });
  assert.equal(db2.version, 2);
  assert.deepEqual(db2.stores().sort(), ['extra', 'records']);
  assert.equal((await db2.get('records', 'keep-me')).type, 'note');
});

test('AES-GCM round trip, fresh IV each time, tampering detected', async () => {
  const key = await generateDataKey();
  const a = await encryptJSON(key, { kg: 72.5 });
  const b = await encryptJSON(key, { kg: 72.5 });
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ct, b.ct);
  assert.deepEqual(await decryptJSON(key, a), { kg: 72.5 });
  const bytes = Uint8Array.from(atob(a.ct), (c) => c.charCodeAt(0)); bytes[0] ^= 1;
  const tampered = { ...a, ct: btoa(String.fromCharCode(...bytes)) };
  await assert.rejects(decryptJSON(key, tampered));
  await assert.rejects(decryptJSON(await generateDataKey(), a)); // wrong key
});

test('empty passphrase is refused by key derivation', async () => {
  await assert.rejects(deriveKek('', randomBytes(16), FAST), /Passphrase required/);
});

test('vault: setup, lock, unlock, wrong passphrase, short passphrase', async () => {
  const { vault } = await fresh();
  assert.equal(await vault.isSetUp(), false);
  await assert.rejects(vault.setup('short'), /at least 8/);
  await vault.setup('correct horse battery');
  assert.equal(vault.isUnlocked, true);
  await assert.rejects(vault.setup('another passphrase'), /already set up/);
  vault.lock();
  assert.equal(vault.isUnlocked, false);
  await assert.rejects(vault.encrypt({ a: 1 }), VaultLockedError);
  await assert.rejects(vault.unlock('wrong passphrase!'), WrongPassphraseError);
  assert.equal(vault.isUnlocked, false);
  await vault.unlock('correct horse battery');
  assert.equal(vault.isUnlocked, true);
});

test('vault stores no passphrase and no plain key', async () => {
  const { db, vault } = await fresh();
  await vault.setup('my secret phrase 123');
  const cfg = JSON.stringify(await db.get('settings', 'vault'));
  assert.doesNotMatch(cfg, /my secret phrase/);
  assert.match(cfg, /wrappedKey/);
});

test('change passphrase keeps old encrypted data readable; old passphrase stops working', async () => {
  const { vault, repo } = await fresh();
  await vault.setup('first passphrase');
  const rec = await repo.create({ type: 'water', domain: 'health', body: { glasses: 3 } });
  await assert.rejects(vault.changePassphrase('not the old one', 'second passphrase'), WrongPassphraseError);
  await vault.changePassphrase('first passphrase', 'second passphrase');
  vault.lock();
  await assert.rejects(vault.unlock('first passphrase'), WrongPassphraseError);
  await vault.unlock('second passphrase');
  assert.equal((await repo.get(rec.id)).body.glasses, 3);
});

test('health and sensitive types are encrypted at rest; plain data is not', async () => {
  const { vault, repo } = await fresh();
  await vault.setup('a good passphrase');
  const health = await repo.create({ type: 'weight', domain: 'health', body: { kg: 81.2, note: 'after gym' } });
  const memory = await repo.create({ type: 'memory', domain: 'personal', body: { fact: 'prefers short answers' } });
  const task = await repo.create({ type: 'task', domain: 'business', body: { title: 'Invoice' } });
  for (const r of [health, memory]) {
    const raw = await repo.getRaw(r.id);
    assert.equal(raw.enc, true);
    assert.ok(isEncrypted(raw.body));
    assert.doesNotMatch(JSON.stringify(raw), /81\.2|after gym|short answers/);
  }
  assert.equal((await repo.getRaw(task.id)).body.title, 'Invoice');
  assert.equal(mustEncrypt('task', 'business'), false);
  assert.equal(mustEncrypt('task', 'health'), true);
});

test('encrypted data cannot be written or read while locked', async () => {
  const { vault, repo } = await fresh();
  await vault.setup('a good passphrase');
  const rec = await repo.create({ type: 'sleep', domain: 'health', body: { hours: 7 } });
  vault.lock();
  await assert.rejects(repo.create({ type: 'sleep', domain: 'health', body: { hours: 6 } }), VaultLockedError);
  await assert.rejects(repo.get(rec.id), VaultLockedError);
  const list = await repo.list({ domain: 'health' });
  assert.equal(list.length, 0);
  assert.equal(list.lockedCount, 1);
  // Without any vault set up, health data is refused rather than stored in plain text
  const other = await fresh();
  await assert.rejects(other.repo.create({ type: 'water', domain: 'health', body: { glasses: 1 } }), VaultLockedError);
});

test('repository validates type and domain', async () => {
  const { repo } = await fresh();
  await assert.rejects(repo.create({ type: 'Task!', domain: 'business' }), /Invalid record type/);
  await assert.rejects(repo.create({ type: 'task', domain: 'work' }), /Invalid domain/);
});

test('update bumps version; remove leaves a tombstone; purge deletes', async () => {
  const { repo } = await fresh();
  const r = await repo.create({ type: 'task', domain: 'business', body: { title: 'A', done: false } });
  const u = await repo.update(r.id, { done: true });
  assert.equal(u.version, 2);
  assert.deepEqual(u.body, { title: 'A', done: true });
  assert.equal(await repo.remove(r.id), true);
  assert.equal(await repo.get(r.id), null);
  const tomb = await repo.get(r.id, { includeDeleted: true });
  assert.equal(tomb.deleted, true);
  assert.equal(tomb.body, null);
  assert.equal((await repo.list({ type: 'task' })).length, 0);
  await repo.purge(r.id);
  assert.equal(await repo.getRaw(r.id), undefined);
});

test('secrets are encrypted, updatable, and need an unlocked vault', async () => {
  const { vault, repo } = await fresh();
  await vault.setup('a good passphrase');
  await repo.setSecret('gemini', 'AIza-test-key-1');
  await repo.setSecret('gemini', 'AIza-test-key-2');
  assert.equal(await repo.getSecret('gemini'), 'AIza-test-key-2');
  assert.equal((await repo.list({ type: 'secret' })).length, 1);
  const raw = await repo.getRaw((await repo.list({ type: 'secret' }))[0].id);
  assert.doesNotMatch(JSON.stringify(raw), /AIza-test/);
  vault.lock();
  await assert.rejects(repo.getSecret('gemini'), VaultLockedError);
});

test('trim keeps only the newest entries', async () => {
  const { db } = await fresh();
  for (let i = 0; i < 10; i++) await db.add('log', { time: i });
  assert.equal(await db.trim('log', 4), 6);
  const rest = await db.getAll('log');
  assert.deepEqual(rest.map((r) => r.time), [6, 7, 8, 9]);
});
