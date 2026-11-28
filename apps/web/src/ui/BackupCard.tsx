import { ShieldCheck } from 'lucide-react';
import { List, Row } from './List';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useSession } from '../core/session';
import { lastBackupAt, makeBackup, markBackedUp, parseBackup, recordCount, saveBackup, type Backup } from '../lib/backup';
import { Card } from './Card';

export const daysSince = (t?: number) => (t ? Math.floor((Date.now() - t) / 86_400_000) : null);

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-ember';

/** Pick a backup file and enter its passcode. Used in Settings and on the lock screen. */
export function RestoreForm({ onCancel, warn }: { onCancel?: () => void; warn?: boolean }) {
  const { restore } = useSession();
  const [backup, setBackup] = useState<Backup | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2 text-left text-sm">
      <input
        aria-label="Backup file"
        type="file"
        accept=".json,application/json"
        className="block w-full text-sm text-ink-2 file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-ink"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          setMsg('');
          setBackup(null);
          if (!f) return;
          try {
            const b = parseBackup(await f.text());
            setBackup(b);
            setMsg(
              `Backup from ${new Date(b.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}, ${b.records.length} items.`,
            );
          } catch (err) {
            setMsg((err as Error).message || 'Could not read that file.');
          }
        }}
      />
      {msg && <p className="text-ink-2">{msg}</p>}
      {backup && (
        <>
          <input
            className={input}
            type="password"
            placeholder="Passcode used when the backup was made"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          {warn && <p className="text-xs text-danger">Restoring replaces everything on this device with the backup.</p>}
        </>
      )}
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-line py-2">
            Cancel
          </button>
        )}
        <button
          type="button"
          disabled={!backup || !code || busy}
          onClick={async () => {
            setBusy(true);
            const ok = await restore(backup!, code);
            setBusy(false);
            if (!ok) setMsg("That passcode doesn't open this backup.");
          }}
          className="press flex-[2] rounded-full bg-ink py-2 font-semibold text-bg disabled:opacity-50"
        >
          {busy ? 'Restoring…' : 'Restore'}
        </button>
      </div>
    </div>
  );
}

export function BackupCard() {
  const [last, setLast] = useState<number | undefined>();
  const [msg, setMsg] = useState('');
  const [restoring, setRestoring] = useState(false);
  useEffect(() => {
    lastBackupAt().then(setLast);
  }, []);
  const d = daysSince(last);
  return (
    <Card title="Backup">
      <p className="mb-3 text-sm text-ink-2">
        Your data lives only on this device. A backup is one encrypted file you can keep in iCloud Drive or OneDrive. It can only be opened
        with your passcode, and restores everything on a new phone or computer.
      </p>
      <p className="mb-3 text-sm">
        {d == null ? 'No backup yet.' : d === 0 ? 'Last backup: today.' : `Last backup: ${d} day${d === 1 ? '' : 's'} ago.`}
      </p>
      {restoring ? (
        <RestoreForm warn onCancel={() => setRestoring(false)} />
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              const r = await saveBackup(await makeBackup());
              if (r === 'cancelled') return setMsg('Backup cancelled.');
              await markBackedUp();
              setLast(Date.now());
              setMsg(r === 'shared' ? 'Backup saved.' : 'Backup downloaded. Keep it somewhere safe, like OneDrive.');
            }}
            className="press flex-[2] rounded-full bg-ink py-2 font-semibold text-bg"
          >
            Back up now
          </button>
          <button type="button" onClick={() => setRestoring(true)} className="flex-1 rounded-xl border border-line py-2 text-sm">
            Restore
          </button>
        </div>
      )}
      {msg && <p className="mt-2 text-sm text-ink-2">{msg}</p>}
    </Card>
  );
}

/** Nudge on Today when there's data worth keeping and no recent backup. */
export function BackupNudge() {
  const [show, setShow] = useState<number | null | false>(false);
  useEffect(() => {
    Promise.all([lastBackupAt(), recordCount()]).then(([t, n]) => {
      const d = daysSince(t);
      if (n >= 15 && (d == null || d >= 14)) setShow(d);
    });
  }, []);
  if (show === false) return null;
  return (
    <List>
      <Row
        to="/settings"
        icon={ShieldCheck}
        tint="var(--ember)"
        title={show == null ? 'Back up your data' : `Last backup ${show} days ago`}
        detail="Save an encrypted copy in Settings"
      />
    </List>
  );
}
