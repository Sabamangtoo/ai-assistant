// Records repository: the only way the app reads/writes user data (DATA-001, MEM-007, SEC-001, SEC-002, SEC-006).
// - Every record belongs to a data domain (personal / business / health / system).
// - Health data and sensitive types (memories, messages, conversations, secrets) are ALWAYS encrypted;
//   writing or reading them needs an unlocked vault.
// - Delete = tombstone (keeps sync safe); purge = permanent removal.
import { isEncrypted } from './crypto.js';
import { VaultLockedError } from './vault.js';

export const DOMAINS = Object.freeze(['personal', 'business', 'health', 'system']);
export const ENCRYPTED_DOMAINS = Object.freeze(['health']);
export const ENCRYPTED_TYPES = Object.freeze(['memory', 'message', 'conversation', 'secret']);

export const mustEncrypt = (type, domain) => ENCRYPTED_DOMAINS.includes(domain) || ENCRYPTED_TYPES.includes(type);

const newId = () => globalThis.crypto.randomUUID();

export function createRepository(db, vault, { now = () => Date.now() } = {}) {
  async function seal(type, domain, body) {
    if (!mustEncrypt(type, domain)) return { body, enc: false };
    if (!vault.isUnlocked) throw new VaultLockedError();
    return { body: await vault.encrypt(body), enc: true };
  }
  async function open(rec) {
    if (!rec) return null;
    if (!rec.enc) return rec;
    if (!isEncrypted(rec.body)) throw new Error(`Record ${rec.id} is marked encrypted but is not`);
    return { ...rec, body: await vault.decrypt(rec.body) };
  }
  function validate(type, domain) {
    if (typeof type !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(type)) throw new Error(`Invalid record type "${type}"`);
    if (!DOMAINS.includes(domain)) throw new Error(`Invalid domain "${domain}" (use ${DOMAINS.join(', ')})`);
  }

  return {
    async create({ type, domain, body = {} }) {
      validate(type, domain);
      const t = now();
      const sealed = await seal(type, domain, body);
      const rec = { id: newId(), type, domain, ...sealed, createdAt: t, updatedAt: t, version: 1, deleted: false };
      await db.add('records', rec);
      return open(rec);
    },

    /** Returns the record with a readable body (decrypted if needed), or null. Tombstones return null. */
    async get(id, { includeDeleted = false } = {}) {
      const rec = await db.get('records', id);
      if (!rec || (rec.deleted && !includeDeleted)) return null;
      return open(rec);
    },

    /** Raw stored form — used by tests and the self-test to prove encryption at rest. */
    getRaw: (id) => db.get('records', id),

    async update(id, patch) {
      const cur = await this.get(id);
      if (!cur) throw new Error(`Record ${id} not found`);
      const body = { ...cur.body, ...patch };
      const sealed = await seal(cur.type, cur.domain, body);
      const rec = { ...cur, ...sealed, updatedAt: now(), version: cur.version + 1 };
      await db.put('records', rec);
      return open(rec);
    },

    /** List readable records. Encrypted ones are skipped (with a count) when the vault is locked. */
    async list({ type, domain, includeDeleted = false } = {}) {
      const rows = type ? await db.getAll('records', { index: 'type', query: type })
        : domain ? await db.getAll('records', { index: 'domain', query: domain })
          : await db.getAll('records');
      const out = []; let locked = 0;
      for (const r of rows) {
        if ((domain && r.domain !== domain) || (r.deleted && !includeDeleted)) continue;
        if (r.enc && !vault.isUnlocked) { locked++; continue; }
        out.push(await open(r));
      }
      out.sort((a, b) => b.updatedAt - a.updatedAt);
      return Object.assign(out, { lockedCount: locked });
    },

    /** Soft delete: body is wiped, a tombstone stays so other devices learn about the deletion. */
    async remove(id) {
      const rec = await db.get('records', id);
      if (!rec) return false;
      await db.put('records', { ...rec, body: null, enc: false, deleted: true, updatedAt: now(), version: rec.version + 1 });
      return true;
    },

    /** Permanent removal. */
    purge: (id) => db.delete('records', id),

    count: () => db.count('records'),

    // --- secrets (API keys, tokens): always encrypted, never logged (SEC-006) ---
    async setSecret(name, value) {
      const existing = (await this.list({ type: 'secret' })).find((r) => r.body.name === name);
      if (existing) return this.update(existing.id, { value });
      return this.create({ type: 'secret', domain: 'system', body: { name, value } });
    },
    async getSecret(name) {
      if (!vault.isUnlocked) throw new VaultLockedError();
      return (await this.list({ type: 'secret' })).find((r) => r.body.name === name)?.body.value ?? null;
    },
  };
}
