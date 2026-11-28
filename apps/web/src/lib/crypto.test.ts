import { describe, expect, it } from 'vitest';
import { changePasscode, createDataKey, open, seal, unwrapDataKey } from './crypto';

const FAST = 1_000; // keep tests quick; production uses PBKDF2_ITERATIONS

describe('crypto', () => {
  it('round-trips a value with the right key and context', async () => {
    const { key } = await createDataKey('1234', FAST);
    const sealed = await seal(key, { mood: 4 }, 'health:2026-11-28');
    expect(sealed.ct).not.toContain('mood');
    expect(await open(key, sealed, 'health:2026-11-28')).toEqual({ mood: 4 });
  });

  it('rejects a ciphertext moved to another record', async () => {
    const { key } = await createDataKey('1234', FAST);
    const sealed = await seal(key, { mood: 4 }, 'health:a');
    await expect(open(key, sealed, 'health:b')).rejects.toThrow();
  });

  it('returns null for a wrong passcode', async () => {
    const { wrapped } = await createDataKey('1234', FAST);
    expect(await unwrapDataKey(wrapped, '9999')).toBeNull();
    expect(await unwrapDataKey(wrapped, '1234')).not.toBeNull();
  });

  it('changes the passcode without re-encrypting data', async () => {
    const { key, wrapped } = await createDataKey('1234', FAST);
    const sealed = await seal(key, 'hello', 'x:1');
    const rewrapped = await changePasscode(wrapped, '1234', 'abcd');
    expect(rewrapped).not.toBeNull();
    expect(await unwrapDataKey(rewrapped!, '1234')).toBeNull();
    const key2 = await unwrapDataKey(rewrapped!, 'abcd');
    expect(await open(key2!, sealed, 'x:1')).toBe('hello');
  });

  it('creates a non-extractable key', async () => {
    const { key } = await createDataKey('1234', FAST);
    expect(key.extractable).toBe(false);
  });
});
