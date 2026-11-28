// Local database (DATA-001): a thin promise wrapper around IndexedDB.
// Every operation runs in its own transaction, so a write either fully happens or not at all (SEC-012).
// Schema changes are added as new entries in MIGRATIONS — never edit an old migration.

export const DB_NAME = 'assistant';

/** Index i upgrades the database from version i to i+1. */
export const MIGRATIONS = [
  // v1: generic record store (doc 03 §4.6), settings, activity log
  (db) => {
    const records = db.createObjectStore('records', { keyPath: 'id' });
    records.createIndex('type', 'type');
    records.createIndex('domain', 'domain');
    records.createIndex('updatedAt', 'updatedAt');
    db.createObjectStore('settings', { keyPath: 'key' });
    const log = db.createObjectStore('log', { keyPath: 'seq', autoIncrement: true });
    log.createIndex('time', 'time');
  },
];
export const DB_VERSION = MIGRATIONS.length;

const req2p = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/**
 * @param {{name?: string, factory?: IDBFactory, migrations?: Function[]}} [opts]
 */
export function openDB({ name = DB_NAME, factory = globalThis.indexedDB, migrations = MIGRATIONS } = {}) {
  if (!factory) return Promise.reject(new Error('IndexedDB unavailable in this browser'));
  return new Promise((resolve, reject) => {
    const req = factory.open(name, migrations.length);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      for (let v = e.oldVersion; v < migrations.length; v++) migrations[v](db, req.transaction);
    };
    req.onblocked = () => reject(new Error('Database upgrade blocked — close other tabs of this app'));
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(wrap(req.result));
  });
}

function wrap(idb) {
  const run = (store, mode, fn) => new Promise((resolve, reject) => {
    const tx = idb.transaction(store, mode);
    let result;
    Promise.resolve(fn(tx.objectStore(store))).then((r) => { result = r; }, reject);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
  return {
    name: idb.name,
    version: idb.version,
    stores: () => [...idb.objectStoreNames],
    get: (store, key) => run(store, 'readonly', (s) => req2p(s.get(key))),
    put: (store, value) => run(store, 'readwrite', (s) => req2p(s.put(value))),
    add: (store, value) => run(store, 'readwrite', (s) => req2p(s.add(value))),
    delete: (store, key) => run(store, 'readwrite', (s) => req2p(s.delete(key))),
    clear: (store) => run(store, 'readwrite', (s) => req2p(s.clear())),
    count: (store) => run(store, 'readonly', (s) => req2p(s.count())),
    getAll: (store, { index, query, count } = {}) =>
      run(store, 'readonly', (s) => req2p((index ? s.index(index) : s).getAll(query, count))),
    /** Delete the oldest entries so at most `keep` remain (used for the activity log). */
    trim: (store, keep) => run(store, 'readwrite', async (s) => {
      const total = await req2p(s.count());
      if (total <= keep) return 0;
      const keys = await req2p(s.getAllKeys(null, total - keep));
      await Promise.all(keys.map((k) => req2p(s.delete(k))));
      return keys.length;
    }),
    close: () => idb.close(),
  };
}

/** Deletes the whole database (used by "delete everything" — Day 6). */
export function deleteDB({ name = DB_NAME, factory = globalThis.indexedDB } = {}) {
  return req2p(factory.deleteDatabase(name));
}
