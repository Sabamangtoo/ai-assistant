// App context: opens the database once and wires the core services together.
import { openDB } from '../data/db.js';
import { Vault } from '../data/vault.js';
import { createRepository } from '../data/repository.js';
import { runSelfTest } from '../data/self-test.js';
import { createLog } from './log.js';
import { createPermissions } from './permissions.js';
import { createToolRegistry } from './tools.js';
import { confirmDialog } from '../ui/confirm.js';

export const AUTO_LOCK_MS = 5 * 60 * 1000;
let ctxPromise = null;

export function getContext() {
  ctxPromise ??= init();
  return ctxPromise;
}

async function init() {
  const db = await openDB();
  const log = createLog(db);
  const vault = new Vault(db);
  const repo = createRepository(db, vault);
  const permissions = createPermissions(db, log);
  const tools = createToolRegistry({ permissions, log, confirm: confirmDialog });

  // --- built-in tools (only real, working actions) ---
  permissions.define({
    id: 'activity-log.manage', label: 'Clear the activity log',
    description: 'Lets you permanently delete the activity log on this device. Each clear still asks for confirmation.',
    sensitive: true, defaultGranted: true,
  });
  tools.register({
    name: 'activity-log.clear', label: 'Clear activity log', category: 'delete', sensitive: true,
    permissions: ['activity-log.manage'],
    describe: () => ({ action: 'Permanently delete the activity log', target: 'All log entries on this device', irreversible: true }),
    run: () => log.clear(),
  });
  tools.register({ name: 'storage.self-test', label: 'Storage self-test', run: () => runSelfTest({ repo, vault }) });

  vault.onChange((unlocked) => log.add({ kind: 'security', event: unlocked ? 'vault unlocked' : 'vault locked', outcome: 'ok' }));
  setupAutoLock(vault);
  window.addEventListener('error', (e) => { log.add({ kind: 'error', event: 'uncaught error', code: e.error?.name || 'Error' }); });
  window.addEventListener('unhandledrejection', (e) => { log.add({ kind: 'error', event: 'unhandled promise rejection', code: e.reason?.name || 'Error' }); });
  return { db, log, vault, repo, permissions, tools };
}

/** Lock the vault after AUTO_LOCK_MS without interaction (SEC-005). Checked on a timer and when the app returns to view. */
function setupAutoLock(vault) {
  let last = Date.now();
  const touch = () => { last = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'scroll']) window.addEventListener(ev, touch, { passive: true });
  const check = () => { if (vault.isUnlocked && Date.now() - last > AUTO_LOCK_MS) vault.lock(); };
  setInterval(check, 30_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  vault.onChange((unlocked) => { if (unlocked) touch(); });
}
