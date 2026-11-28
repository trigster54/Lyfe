import { useEffect, useState } from 'react';
import { useVault } from '../core/session';
import { disableSync, enableSync, getSyncConfig, resumeSync, syncNow, type SyncConfig, type SyncResult } from '../lib/sync';
import { getMeta } from '../lib/vault';
import { Card } from './Card';

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60_000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
};

export function SyncCard() {
  const vault = useVault();
  const [cfg, setCfg] = useState<SyncConfig | undefined | null>(null);
  const [paused, setPaused] = useState(false);
  const [last, setLast] = useState<SyncResult>();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setCfg(await getSyncConfig(vault));
    setPaused(!!(await getMeta<boolean>('syncDisabled')));
    setLast(await getMeta<SyncResult>('syncLast'));
  };
  useEffect(() => {
    refresh();
  }, [vault]);

  const run = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await syncNow(vault);
      if (r) setMsg(`Synced: sent ${r.pushed}, received ${r.pulled}.`);
    } catch {
      setMsg("Couldn't reach the sync server. Check your connection and try again.");
    }
    setBusy(false);
    await refresh();
  };

  if (cfg === null) return null;
  return (
    <Card title="Sync between devices">
      {!cfg ? (
        <>
          <p className="mb-3 text-sm text-ink-2">
            Keep your iPhone and PC in step. Everything is encrypted on the device before it leaves, so the sync server only ever holds data
            it can't read.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await enableSync(vault);
              await run();
            }}
            className="press w-full rounded-full bg-ink py-2 font-semibold text-bg disabled:opacity-50"
          >
            Turn on sync
          </button>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm">
            {paused ? 'Paused on this device.' : last ? `On. Last synced ${ago(last.at)}.` : 'On. Not synced yet.'}
          </p>
          <p className="mb-3 text-xs text-ink-2">
            To add another device: back up here, then on the new device choose "Restore from a backup" on the lock screen. It joins sync
            automatically.
          </p>
          <div className="flex gap-2">
            {paused ? (
              <button
                type="button"
                onClick={async () => {
                  await resumeSync();
                  await run();
                }}
                className="press flex-[2] rounded-full bg-ink py-2 font-semibold text-bg"
              >
                Resume sync
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={run}
                className="press flex-[2] rounded-full bg-ink py-2 font-semibold text-bg disabled:opacity-50"
              >
                {busy ? 'Syncing…' : 'Sync now'}
              </button>
            )}
            {!paused && (
              <button
                type="button"
                onClick={async () => {
                  await disableSync();
                  await refresh();
                }}
                className="flex-1 rounded-xl border border-line py-2 text-sm"
              >
                Pause here
              </button>
            )}
          </div>
        </>
      )}
      {msg && <p className="mt-2 text-sm text-ink-2">{msg}</p>}
    </Card>
  );
}
