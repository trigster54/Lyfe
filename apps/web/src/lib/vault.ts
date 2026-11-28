// Encrypted on-device store backed by IndexedDB.
// Only ciphertext is written; collection names and ids are kept in the clear
// so records can be listed, and are bound to the ciphertext as AAD.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { open, seal, type Sealed, type WrappedKey } from './crypto';

interface StoredRecord extends Sealed {
  key: string;
  collection: string;
  id: string;
  updatedAt: number;
}

interface LyfeDB extends DBSchema {
  meta: { key: string; value: unknown };
  records: { key: string; value: StoredRecord; indexes: { byCollection: string } };
}

const DB_NAME = 'lyfe';

let dbPromise: Promise<IDBPDatabase<LyfeDB>> | null = null;

export function db(): Promise<IDBPDatabase<LyfeDB>> {
  dbPromise ??= openDB<LyfeDB>(DB_NAME, 1, {
    upgrade(d) {
      d.createObjectStore('meta');
      const records = d.createObjectStore('records', { keyPath: 'key' });
      records.createIndex('byCollection', 'collection');
    },
  });
  return dbPromise;
}

export async function getWrappedKey(): Promise<WrappedKey | undefined> {
  return (await (await db()).get('meta', 'wrappedKey')) as WrappedKey | undefined;
}

export async function setWrappedKey(w: WrappedKey): Promise<void> {
  await (await db()).put('meta', w, 'wrappedKey');
}

const ctx = (collection: string, id: string) => `${collection}:${id}`;

export class Vault {
  constructor(private readonly key: CryptoKey) {}

  async put<T>(collection: string, id: string, value: T): Promise<void> {
    const sealed = await seal(this.key, value, ctx(collection, id));
    await (await db()).put('records', { key: ctx(collection, id), collection, id, updatedAt: Date.now(), ...sealed });
  }

  async get<T>(collection: string, id: string): Promise<T | undefined> {
    const rec = await (await db()).get('records', ctx(collection, id));
    return rec ? open<T>(this.key, rec, rec.key) : undefined;
  }

  async list<T>(collection: string): Promise<{ id: string; value: T; updatedAt: number }[]> {
    const recs = await (await db()).getAllFromIndex('records', 'byCollection', collection);
    return Promise.all(recs.map(async (r) => ({ id: r.id, updatedAt: r.updatedAt, value: await open<T>(this.key, r, r.key) })));
  }

  async delete(collection: string, id: string): Promise<void> {
    const d = await db();
    await d.delete('records', ctx(collection, id));
    // Remember the deletion so sync can pass it on to other devices.
    const t = ((await d.get('meta', 'tombstones')) as Tombstones | undefined) ?? {};
    t[ctx(collection, id)] = { collection, id, at: Date.now() };
    await d.put('meta', t, 'tombstones');
  }
}

// --- Raw access for sync (ciphertext only, never decrypted here) ---------------------

export type Tombstones = Record<string, { collection: string; id: string; at: number }>;
export type RawRecord = StoredRecord;

export async function changedSince(t: number): Promise<RawRecord[]> {
  return (await (await db()).getAll('records')).filter((r) => r.updatedAt > t);
}

export async function getTombstones(): Promise<Tombstones> {
  return ((await (await db()).get('meta', 'tombstones')) as Tombstones | undefined) ?? {};
}

export async function clearTombstones(keys: string[]): Promise<void> {
  const d = await db();
  const t = await getTombstones();
  for (const k of keys) delete t[k];
  await d.put('meta', t, 'tombstones');
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('meta', key)) as T | undefined;
}

export async function deleteMeta(key: string): Promise<void> {
  await (await db()).delete('meta', key);
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await (await db()).put('meta', value, key);
}

/** Applies records from another device, newest write wins. Returns how many changed here. */
export async function applyRemote(
  recs: (Omit<RawRecord, 'iv' | 'ct'> & { iv?: string; ct?: string; deleted?: boolean })[],
): Promise<number> {
  const d = await db();
  let changed = 0;
  for (const r of recs) {
    const local = await d.get('records', r.key);
    if (r.deleted) {
      if (local && local.updatedAt <= r.updatedAt) {
        await d.delete('records', r.key);
        changed++;
      }
    } else if (!local || local.updatedAt < r.updatedAt) {
      await d.put('records', { key: r.key, collection: r.collection, id: r.id, updatedAt: r.updatedAt, iv: r.iv!, ct: r.ct! });
      changed++;
    }
  }
  return changed;
}

/** Erase everything on this device. */
export async function wipe(): Promise<void> {
  const d = await db();
  await d.clear('records');
  await d.clear('meta');
}
