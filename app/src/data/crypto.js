// Encryption helpers built only on WebCrypto (browser built-in; also available in Node for tests).
// Design (doc 07 §2):
//   passphrase --PBKDF2-SHA256 (random salt)--> key-encryption key (KEK)
//   random AES-GCM-256 data key, stored only in "wrapped" (encrypted) form by the KEK
//   each record body: AES-GCM with a fresh random 12-byte IV (authenticated: tampering is detected)

export const PBKDF2_ITERATIONS = 600_000;
const subtle = () => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('WebCrypto unavailable (page must be HTTPS or localhost)');
  return s;
};

export const toB64 = (buf) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
export const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

/** Passphrase -> AES-KW key used only to wrap/unwrap the data key. */
export async function deriveKek(passphrase, salt, iterations = PBKDF2_ITERATIONS) {
  if (typeof passphrase !== 'string' || passphrase.length === 0) throw new Error('Passphrase required');
  const base = await subtle().importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey'],
  );
}

/** New random data key (extractable only so it can be wrapped). */
export const generateDataKey = () =>
  subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);

export async function wrapDataKey(dataKey, kek) {
  return toB64(await subtle().wrapKey('raw', dataKey, kek, 'AES-KW'));
}

/** Throws (OperationError) when the passphrase-derived KEK is wrong. */
export async function unwrapDataKey(wrappedB64, kek) {
  return subtle().unwrapKey('raw', fromB64(wrappedB64), kek, 'AES-KW',
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Encrypt any JSON value -> { alg, iv, ct } (all base64 strings). */
export async function encryptJSON(dataKey, value) {
  const iv = randomBytes(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, dataKey, new TextEncoder().encode(JSON.stringify(value)));
  return { alg: 'AES-GCM-256', iv: toB64(iv), ct: toB64(ct) };
}

export async function decryptJSON(dataKey, box) {
  if (!box || box.alg !== 'AES-GCM-256') throw new Error('Not an encrypted value');
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, dataKey, fromB64(box.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

export const isEncrypted = (v) => !!v && typeof v === 'object' && v.alg === 'AES-GCM-256' && 'ct' in v;
