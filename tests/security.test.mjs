// SEC-006: no secrets in the repository. Self-test module behaviour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { ROOT } from '../scripts/lib/requirements.mjs';
import { openDB } from '../app/src/data/db.js';
import { Vault } from '../app/src/data/vault.js';
import { createRepository } from '../app/src/data/repository.js';
import { runSelfTest } from '../app/src/data/self-test.js';

const SECRET_PATTERNS = [
  [/AIza[0-9A-Za-z_-]{35}/, 'Google API key'],
  [/sk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/, 'OpenAI/Anthropic key'],
  [/gh[pousr]_[A-Za-z0-9]{36,}/, 'GitHub token'],
  [/github_pat_[A-Za-z0-9_]{50,}/, 'GitHub fine-grained token'],
  [/gsk_[A-Za-z0-9]{40,}/, 'Groq key'],
  [/xox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/\d{8,10}:AA[A-Za-z0-9_-]{33}/, 'Telegram bot token'],
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'private key'],
];

test('no file tracked by Git contains an API key, token or private key', () => {
  let files;
  try { files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean); }
  catch { files = null; }
  if (!files) return; // not a git checkout
  for (const f of files) {
    const p = join(ROOT, f);
    if (!existsSync(p) || /\.(png|jpg|ico)$/i.test(f) || f.startsWith('node_modules/')) continue;
    const text = readFileSync(p, 'utf8');
    for (const [re, what] of SECRET_PATTERNS) assert.doesNotMatch(text, re, `${what} found in ${f}`);
  }
});

test('.env files are ignored by Git; only .env.example is committed', () => {
  const ignore = readFileSync(join(ROOT, '.gitignore'), 'utf8');
  assert.match(ignore, /^\.env$/m);
  assert.match(ignore, /^!\.env\.example$/m);
});

async function ctx() {
  const db = await openDB({ factory: new IDBFactory() });
  const vault = new Vault(db, { iterations: 1000 });
  return { db, vault, repo: createRepository(db, vault) };
}

test('self-test passes all steps with an unlocked vault and leaves no test data', async () => {
  const { vault, repo } = await ctx();
  await vault.setup('a good passphrase');
  const r = await runSelfTest({ repo, vault });
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.equal(r.steps.filter((s) => s.ok === true).length, 5);
  assert.equal(await repo.count(), 0);
});

test('self-test skips encryption steps when locked, and still cleans up', async () => {
  const { vault, repo } = await ctx();
  const r = await runSelfTest({ repo, vault });
  assert.equal(r.ok, true);
  assert.equal(r.steps.filter((s) => s.ok === null).length, 2);
  assert.equal(await repo.count(), 0);
});

test('self-test reports failure if encryption is not applied', async () => {
  const { vault, repo } = await ctx();
  await vault.setup('a good passphrase');
  const broken = { ...repo, getRaw: async (id) => ({ ...(await repo.getRaw(id)), enc: false }) };
  const r = await runSelfTest({ repo: broken, vault });
  assert.equal(r.ok, false);
  assert.equal(r.steps.find((s) => s.name === 'Encryption at rest').ok, false);
});
