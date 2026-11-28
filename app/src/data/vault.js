// Vault: holds the data key in memory only while unlocked (SEC-002, SEC-005).
// Stored in the database: salt, iteration count and the WRAPPED data key — never the passphrase
// or the plain key. Wrong passphrase = AES-KW unwrap fails (built-in integrity check).
import {
  PBKDF2_ITERATIONS, deriveKek, generateDataKey, wrapDataKey, unwrapDataKey,
  encryptJSON, decryptJSON, randomBytes, toB64, fromB64,
} from './crypto.js';

export const MIN_PASSPHRASE_LENGTH = 8;
const SETTING_KEY = 'vault';

export class VaultLockedError extends Error {
  constructor() { super('Vault is locked — unlock with your passphrase first'); this.name = 'VaultLockedError'; }
}
export class WrongPassphraseError extends Error {
  constructor() { super('Wrong passphrase'); this.name = 'WrongPassphraseError'; }
}

export class Vault {
  #db; #key = null; #iterations; #listeners = new Set();

  /** @param {{get:Function, put:Function}} db  @param {{iterations?: number}} [opts] */
  constructor(db, { iterations = PBKDF2_ITERATIONS } = {}) { this.#db = db; this.#iterations = iterations; }

  get isUnlocked() { return this.#key !== null; }
  onChange(fn) { this.#listeners.add(fn); return () => this.#listeners.delete(fn); }
  #emit() { for (const fn of this.#listeners) fn(this.isUnlocked); }

  async isSetUp() { return !!(await this.#db.get('settings', SETTING_KEY)); }

  static validatePassphrase(p) {
    if (typeof p !== 'string' || p.length < MIN_PASSPHRASE_LENGTH) {
      throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters`);
    }
  }

  /** First-time setup. Refuses to overwrite an existing vault (that would orphan encrypted data). */
  async setup(passphrase) {
    Vault.validatePassphrase(passphrase);
    if (await this.isSetUp()) throw new Error('Vault already set up — use change passphrase instead');
    const salt = randomBytes(16);
    const kek = await deriveKek(passphrase, salt, this.#iterations);
    const dataKey = await generateDataKey();
    await this.#db.put('settings', {
      key: SETTING_KEY, salt: toB64(salt), iterations: this.#iterations,
      wrappedKey: await wrapDataKey(dataKey, kek), createdAt: Date.now(),
    });
    // Keep only a non-extractable copy in memory.
    this.#key = await unwrapDataKey(await wrapDataKey(dataKey, kek), kek);
    this.#emit();
  }

  async unlock(passphrase) {
    const cfg = await this.#db.get('settings', SETTING_KEY);
    if (!cfg) throw new Error('Vault not set up');
    const kek = await deriveKek(passphrase, fromB64(cfg.salt), cfg.iterations);
    try { this.#key = await unwrapDataKey(cfg.wrappedKey, kek); }
    catch { throw new WrongPassphraseError(); }
    this.#emit();
  }

  lock() { const was = this.isUnlocked; this.#key = null; if (was) this.#emit(); }

  /** Re-wraps the same data key, so existing encrypted records stay readable. */
  async changePassphrase(oldPass, newPass) {
    Vault.validatePassphrase(newPass);
    const cfg = await this.#db.get('settings', SETTING_KEY);
    if (!cfg) throw new Error('Vault not set up');
    const oldKek = await deriveKek(oldPass, fromB64(cfg.salt), cfg.iterations);
    let extractable;
    try {
      extractable = await globalThis.crypto.subtle.unwrapKey('raw', fromB64(cfg.wrappedKey), oldKek, 'AES-KW',
        { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    } catch { throw new WrongPassphraseError(); }
    const salt = randomBytes(16);
    const newKek = await deriveKek(newPass, salt, this.#iterations);
    await this.#db.put('settings', { ...cfg, salt: toB64(salt), iterations: this.#iterations,
      wrappedKey: await wrapDataKey(extractable, newKek), changedAt: Date.now() });
    this.#key = await unwrapDataKey(await wrapDataKey(extractable, newKek), newKek);
    this.#emit();
  }

  async encrypt(value) { if (!this.#key) throw new VaultLockedError(); return encryptJSON(this.#key, value); }
  async decrypt(box) { if (!this.#key) throw new VaultLockedError(); return decryptJSON(this.#key, box); }
}
