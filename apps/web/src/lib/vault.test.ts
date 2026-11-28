import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDataKey } from './crypto';
import { Vault, db, getWrappedKey, setWrappedKey, wipe } from './vault';

describe('vault', () => {
  it('stores only ciphertext and reads it back', async () => {
    const { key, wrapped } = await createDataKey('1234', 1_000);
    await setWrappedKey(wrapped);
    const v = new Vault(key);
    await v.put('health.checkin', '2026-11-28', { mood: 3, note: 'slept badly' });

    const raw = await (await db()).get('records', 'health.checkin:2026-11-28');
    expect(JSON.stringify(raw)).not.toContain('slept badly');

    expect(await v.get('health.checkin', '2026-11-28')).toEqual({ mood: 3, note: 'slept badly' });
    expect((await v.list('health.checkin')).map((r) => r.id)).toEqual(['2026-11-28']);
    expect(await getWrappedKey()).toEqual(wrapped);

    await v.delete('health.checkin', '2026-11-28');
    expect(await v.get('health.checkin', '2026-11-28')).toBeUndefined();

    await wipe();
    expect(await getWrappedKey()).toBeUndefined();
  });
});
