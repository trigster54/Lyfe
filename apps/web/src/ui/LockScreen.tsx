import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { useSession } from '../core/session';
import { RestoreForm } from './BackupCard';

const MIN_LENGTH = 6;

export function LockScreen() {
  const { status, setUp, unlock } = useSession();
  const isNew = status === 'new';
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (isNew) {
      if (code.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters.`);
      if (code !== confirm) return setError("Those passcodes don't match.");
    }
    setBusy(true);
    try {
      if (isNew) await setUp(code);
      else if (!(await unlock(code))) {
        setError('Wrong passcode.');
        setCode('');
      }
    } finally {
      setBusy(false);
    }
  }

  const input =
    'w-full rounded-xl border border-line bg-surface px-4 py-3 text-center text-lg tracking-widest outline-none focus:border-ember';

  return (
    <main className="pt-safe pb-safe flex min-h-full items-center justify-center px-6">
      <form onSubmit={submit} className="w-full max-w-xs space-y-4 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-surface-2">
          <Lock className="size-6 text-ember" />
        </div>
        <div>
          <h1 className="text-xl font-bold">{isNew ? 'Welcome to Lyfe' : 'Lyfe is locked'}</h1>
          <p className="mt-1 text-sm text-ink-2">
            {isNew
              ? 'Choose a passcode. It encrypts everything on this device and cannot be recovered, so keep it safe.'
              : 'Enter your passcode to unlock.'}
          </p>
        </div>
        <input
          className={input}
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          placeholder="Passcode"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
        />
        {isNew && (
          <input
            className={input}
            type="password"
            autoComplete="new-password"
            placeholder="Confirm passcode"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        )}
        {error && <p className="text-sm text-danger">{error}</p>}
        <button
          disabled={busy || !code}
          className="w-full rounded-xl bg-ember py-3 font-semibold text-[#1b1d23] disabled:opacity-50"
        >
          {busy ? 'Working…' : isNew ? 'Create passcode' : 'Unlock'}
        </button>
        {restoring ? (
          <div className="rounded-2xl border border-line bg-surface p-3">
            <RestoreForm warn={!isNew} onCancel={() => setRestoring(false)} />
          </div>
        ) : (
          <button type="button" onClick={() => setRestoring(true)} className="block w-full pt-2 text-sm text-ink-2 underline">
            {isNew ? 'Restore from a backup instead' : 'Restore from a backup'}
          </button>
        )}
        <a href="/help" className="block pt-2 text-sm text-health underline">
          Need support right now?
        </a>
      </form>
    </main>
  );
}
