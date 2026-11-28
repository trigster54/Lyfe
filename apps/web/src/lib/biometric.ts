// Face ID / Touch ID / Windows Hello unlock, without weakening encryption.
//
// A passkey on this device is created with the WebAuthn PRF extension. Each time you
// unlock with Face ID, the passkey returns the same 32-byte secret, which never leaves
// the secure hardware until you pass the biometric check. That secret (via HKDF) wraps
// the data key, exactly like the passcode does. Nothing is sent to any server.
import { fromB64, toB64, unwrapDataKey, type WrappedKey } from './crypto';
import { deleteMeta, getMeta, getWrappedKey, setMeta } from './vault';

const META = 'bioKey';
const enc = new TextEncoder();

interface BioKey {
  credId: string; // base64
  salt: string; // base64, PRF input
  iv: string;
  wrapped: string;
}

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** What the user will recognise: Face ID on iPhone, Windows Hello on a PC. */
export function biometricName(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) return 'Face ID';
  if (/Macintosh/.test(ua)) return 'Touch ID';
  if (/Windows/.test(ua)) return 'Windows Hello';
  return 'your device unlock';
}

export async function biometricAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export const biometricEnabled = async () => !!(await getMeta<BioKey>(META));
export const disableBiometric = () => deleteMeta(META);

async function prfSecret(credId: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer | null> {
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: rand(32),
      rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: credId }],
      userVerification: 'required',
      timeout: 60_000,
      extensions: { prf: { eval: { first: salt } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  const out = cred?.getClientExtensionResults() as { prf?: { results?: { first?: ArrayBuffer } } } | undefined;
  return out?.prf?.results?.first ?? null;
}

async function kekFrom(secret: ArrayBuffer): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('lyfe-biometric-v1'), info: enc.encode('data-key-wrap') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

export type EnrolResult = 'ok' | 'wrong-passcode' | 'unsupported' | 'cancelled';

/** Set up biometric unlock. Needs the passcode once, to reach the data key. */
export async function enableBiometric(passcode: string): Promise<EnrolResult> {
  const w = (await getWrappedKey()) as WrappedKey | undefined;
  const dataKey = w && (await unwrapDataKey(w, passcode, true));
  if (!dataKey) return 'wrong-passcode';
  let credId: Uint8Array<ArrayBuffer>;
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: rand(32),
        rp: { name: 'Lyfe', id: location.hostname },
        user: { id: rand(16), name: 'Lyfe on this device', displayName: 'Lyfe' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
        timeout: 60_000,
        extensions: { prf: {} } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return 'cancelled';
    const ext = cred.getClientExtensionResults() as { prf?: { enabled?: boolean } };
    if (ext.prf?.enabled === false) return 'unsupported';
    credId = new Uint8Array(cred.rawId);
  } catch (e) {
    return (e as Error).name === 'NotAllowedError' ? 'cancelled' : 'unsupported';
  }
  const salt = rand(32);
  let secret: ArrayBuffer | null;
  try {
    secret = await prfSecret(credId, salt);
  } catch {
    return 'cancelled';
  }
  if (!secret) return 'unsupported';
  const iv = rand(12);
  const wrapped = await crypto.subtle.wrapKey('raw', dataKey, await kekFrom(secret), { name: 'AES-GCM', iv });
  await setMeta(META, { credId: toB64(credId), salt: toB64(salt), iv: toB64(iv), wrapped: toB64(wrapped) } satisfies BioKey);
  return 'ok';
}

/** Ask for Face ID and return the data key, or null if cancelled or it no longer matches. */
export async function unlockWithBiometric(): Promise<CryptoKey | null> {
  const b = await getMeta<BioKey>(META);
  if (!b) return null;
  try {
    const secret = await prfSecret(fromB64(b.credId), fromB64(b.salt));
    if (!secret) return null;
    return await crypto.subtle.unwrapKey(
      'raw',
      fromB64(b.wrapped),
      await kekFrom(secret),
      { name: 'AES-GCM', iv: fromB64(b.iv) },
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  } catch {
    return null;
  }
}
