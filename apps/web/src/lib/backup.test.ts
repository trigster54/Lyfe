import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { checkPasscode, makeBackup, parseBackup, restoreBackup } from './backup';
import { createDataKey, unwrapDataKey } from './crypto';
import { Vault, setWrappedKey, wipe } from './vault';

describe('backup', () => {
  it('round-trips the encrypted vault and needs the right passcode', async () => {
    const { key, wrapped } = await createDataKey('first-pass', 1000);
    await setWrappedKey(wrapped);
    await new Vault(key).put('health.checkin', '2026-11-28', { mood: 4 });
    const b = parseBackup(JSON.stringify(await makeBackup()));
    expect(JSON.stringify(b)).not.toContain('mood');
    expect(await checkPasscode(b, 'wrong')).toBe(false);
    expect(await checkPasscode(b, 'first-pass')).toBe(true);

    await wipe();
    await restoreBackup(b);
    const k2 = await unwrapDataKey(b.wrappedKey, 'first-pass');
    expect(await new Vault(k2!).get('health.checkin', '2026-11-28')).toEqual({ mood: 4 });
  });

  it('rejects files that are not Lyfe backups', () => {
    expect(() => parseBackup('{"hello":1}')).toThrow(/not a Lyfe backup/);
  });
});
