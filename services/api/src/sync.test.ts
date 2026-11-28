import { describe, expect, it } from 'vitest';
import { SyncRoom, SyncStore, type KvStorage, type SyncRecord } from './sync';

class MemStorage implements KvStorage {
  m = new Map<string, unknown>();
  async get<T>(k: string) {
    return this.m.get(k) as T | undefined;
  }
  async put(entries: Record<string, unknown>) {
    if (Object.keys(entries).length > 128) throw new Error('too many keys');
    for (const [k, v] of Object.entries(entries)) this.m.set(k, structuredClone(v));
  }
  async list<T>({ prefix, start, limit }: { prefix: string; start?: string; limit?: number }) {
    const keys = [...this.m.keys()].filter((k) => k.startsWith(prefix) && (!start || k >= start)).sort().slice(0, limit);
    return new Map(keys.map((k) => [k, this.m.get(k) as T]));
  }
}

const rec = (id: string, updatedAt: number, ct = `ct-${id}-${updatedAt}`): SyncRecord => ({ key: `c:${id}`, collection: 'c', id, updatedAt, iv: 'iv', ct });
const TOKEN = 'x'.repeat(43);

describe('sync store', () => {
  it('pushes, pulls from a cursor, and keeps the newest write', async () => {
    const s = new SyncStore(new MemStorage());
    expect((await s.push([rec('a', 1), rec('b', 1)])).cursor).toBe(2);
    expect((await s.push([rec('a', 5, 'newer')])).accepted).toBe(1);
    expect((await s.push([rec('a', 3, 'older')])).accepted).toBe(0);
    const all = await s.pull(0);
    expect(all.records.map((r) => [r.id, r.ct])).toEqual([
      ['b', 'ct-b-1'],
      ['a', 'newer'],
    ]);
    expect(all.cursor).toBe(3);
    expect((await s.pull(3)).records).toEqual([]);
  });

  it('carries deletions as tombstones', async () => {
    const s = new SyncStore(new MemStorage());
    await s.push([rec('a', 1)]);
    await s.push([{ key: 'c:a', collection: 'c', id: 'a', updatedAt: 2, deleted: true }]);
    expect((await s.pull(1)).records).toEqual([{ key: 'c:a', collection: 'c', id: 'a', updatedAt: 2, deleted: true }]);
  });

  it('handles big batches within the 128-key limit and pages pulls', async () => {
    const s = new SyncStore(new MemStorage());
    await s.push(Array.from({ length: 200 }, (_, i) => rec(`r${i}`, 1)));
    const p1 = await s.pull(0, 150);
    expect(p1.records).toHaveLength(150);
    expect(p1.more).toBe(true);
    const p2 = await s.pull(p1.cursor, 150);
    expect(p2.records).toHaveLength(50);
    expect(p2.more).toBe(false);
  });
});

describe('sync room', () => {
  const call = (room: SyncRoom, path: string, token: string, body?: unknown) =>
    room.fetch(
      new Request(`https://do${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      }),
    );

  it('is claimed by the first token and rejects others', async () => {
    const room = new SyncRoom({ storage: new MemStorage() });
    expect((await call(room, '/pull?since=0', TOKEN)).status).toBe(200);
    expect((await call(room, '/pull?since=0', 'y'.repeat(43))).status).toBe(401);
    expect((await call(room, '/pull?since=0', 'short')).status).toBe(401);
  });

  it('rejects malformed records', async () => {
    const room = new SyncRoom({ storage: new MemStorage() });
    expect((await call(room, '/push', TOKEN, { records: [{ key: 'x:y', collection: 'x', id: 'z', updatedAt: 1, iv: 'a', ct: 'b' }] })).status).toBe(400);
    expect((await call(room, '/push', TOKEN, { records: [rec('a', 1)] })).status).toBe(200);
  });
});
