// Encryption for everything Lyfe stores on the device.
//
// A random 256-bit AES-GCM "data key" encrypts every record. The data key is
// itself wrapped (encrypted) with a key derived from the user's passcode via
// PBKDF2-SHA256, so the passcode is never stored and changing it only means
// re-wrapping one key.

const enc = new TextEncoder();
const dec = new TextDecoder();

export const PBKDF2_ITERATIONS = 600_000;

export interface WrappedKey {
  version: 1;
  salt: string; // base64
  iv: string; // base64
  wrapped: string; // base64
  iterations: number;
}

export interface Sealed {
  iv: string; // base64
  ct: string; // base64
}

export function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n));
}

async function deriveKek(passcode: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

/** Create a new data key protected by `passcode`. Returns the unlocked key and its wrapped form to store. */
export async function createDataKey(
  passcode: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<{ key: CryptoKey; wrapped: WrappedKey }> {
  const dataKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const wrapped = await wrapDataKey(dataKey, passcode, iterations);
  // Re-import as non-extractable so page scripts can't export it later.
  const key = await unwrapDataKey(wrapped, passcode);
  if (!key) throw new Error('Failed to unwrap freshly created key');
  return { key, wrapped };
}

async function wrapDataKey(dataKey: CryptoKey, passcode: string, iterations: number): Promise<WrappedKey> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveKek(passcode, salt, iterations);
  const wrapped = await crypto.subtle.wrapKey('raw', dataKey, kek, { name: 'AES-GCM', iv });
  return { version: 1, salt: toB64(salt), iv: toB64(iv), wrapped: toB64(wrapped), iterations };
}

/** Returns the data key, or null if the passcode is wrong. */
export async function unwrapDataKey(w: WrappedKey, passcode: string, extractable = false): Promise<CryptoKey | null> {
  const kek = await deriveKek(passcode, fromB64(w.salt), w.iterations);
  try {
    return await crypto.subtle.unwrapKey(
      'raw',
      fromB64(w.wrapped),
      kek,
      { name: 'AES-GCM', iv: fromB64(w.iv) },
      { name: 'AES-GCM', length: 256 },
      extractable,
      ['encrypt', 'decrypt'],
    );
  } catch {
    return null;
  }
}

/** Re-wrap the data key under a new passcode. Records do not need re-encrypting. */
export async function changePasscode(
  w: WrappedKey,
  oldPasscode: string,
  newPasscode: string,
): Promise<WrappedKey | null> {
  const key = await unwrapDataKey(w, oldPasscode, true);
  if (!key) return null;
  return wrapDataKey(key, newPasscode, w.iterations);
}

/** Encrypt a JSON value. `context` (e.g. "health.checkin:2026-11-28") is bound as AAD so a ciphertext can't be swapped between records. */
export async function seal(key: CryptoKey, value: unknown, context: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(context) },
    key,
    enc.encode(JSON.stringify(value)),
  );
  return { iv: toB64(iv), ct: toB64(ct) };
}

export async function open<T>(key: CryptoKey, sealed: Sealed, context: string): Promise<T> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(sealed.iv), additionalData: enc.encode(context) },
    key,
    fromB64(sealed.ct),
  );
  return JSON.parse(dec.decode(pt)) as T;
}
