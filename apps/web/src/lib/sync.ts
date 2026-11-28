// End-to-end encrypted sync. Records travel as the ciphertext the vault already
// stores; the server (services/api, one Durable Object per group) never sees a key.
// Devices must share the same data key, which they do once one is restored from
// the other's backup. The sync group and token live inside the encrypted vault,
// so they travel with that backup too.

import { API_URL } from '../config';
import { toB64 } from './crypto';
import { applyRemote, changedSince, clearTombstones, getMeta, getTombstones, setMeta, type Vault } from './vault';

export const SYNC_CONFIG = 'sync.config';

export interface SyncConfig {
  group: string;
  token: string;
  createdAt: string;
}

const b64url = (n: number) => toB64(crypto.getRandomValues(new Uint8Array(n))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const getSyncConfig = (v: Vault) => v.get<SyncConfig>(SYNC_CONFIG, 'me');

export async function enableSync(v: Vault): Promise<SyncConfig> {
  const cfg: SyncConfig = { group: b64url(18), token: b64url(32), createdAt: new Date().toISOString() };
  await v.put(SYNC_CONFIG, 'me', cfg);
  await setMeta('syncCursor', 0);
  await setMeta('syncPushedAt', 0);
  return cfg;
}

/** Stops syncing on this device only. Other devices keep their copy of the data. */
export async function disableSync(): Promise<void> {
  await setMeta('syncDisabled', true);
}

export async function resumeSync(): Promise<void> {
  await setMeta('syncDisabled', false);
}

export interface SyncResult {
  pushed: number;
  pulled: number;
  at: number;
}

async function call(cfg: SyncConfig, path: string, body?: unknown) {
  const res = await fetch(`${API_URL}/sync/${cfg.group}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${cfg.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`sync ${path} failed (${res.status})`);
  return res.json();
}

let running: Promise<SyncResult | null> | null = null;

/** Push local changes, then pull everything newer. Safe to call often; overlapping calls share one run. */
export function syncNow(v: Vault): Promise<SyncResult | null> {
  running ??= (async () => {
    try {
      const cfg = await getSyncConfig(v);
      if (!cfg || (await getMeta<boolean>('syncDisabled'))) return null;

      // Push
      const pushedAt = (await getMeta<number>('syncPushedAt')) ?? 0;
      const tombs = await getTombstones();
      const out = [
        ...(await changedSince(pushedAt)).map((r) => ({ key: r.key, collection: r.collection, id: r.id, updatedAt: r.updatedAt, iv: r.iv, ct: r.ct })),
        ...Object.entries(tombs).map(([key, t]) => ({ key, collection: t.collection, id: t.id, updatedAt: t.at, deleted: true as const })),
      ];
      let maxAt = pushedAt;
      for (let i = 0; i < out.length; i += 150) {
        const batch = out.slice(i, i + 150);
        await call(cfg, 'push', { records: batch });
        for (const r of batch) if (!('deleted' in r)) maxAt = Math.max(maxAt, r.updatedAt);
      }
      await setMeta('syncPushedAt', maxAt);
      await clearTombstones(Object.keys(tombs));

      // Pull
      let cursor = (await getMeta<number>('syncCursor')) ?? 0;
      let pulled = 0;
      for (;;) {
        const page = (await call(cfg, `pull?since=${cursor}`)) as { records: Parameters<typeof applyRemote>[0]; cursor: number; more: boolean };
        pulled += await applyRemote(page.records);
        cursor = page.cursor;
        if (!page.more) break;
      }
      await setMeta('syncCursor', cursor);
      const result = { pushed: out.length, pulled, at: Date.now() };
      await setMeta('syncLast', result);
      if (pulled) window.dispatchEvent(new CustomEvent('lyfe:remote-change'));
      return result;
    } finally {
      running = null;
    }
  })();
  return running;
}
