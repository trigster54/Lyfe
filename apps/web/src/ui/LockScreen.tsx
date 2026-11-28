import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, ScanFace } from 'lucide-react';
import { biometricEnabled, biometricName } from '../lib/biometric';
import { useSession } from '../core/session';
import { RestoreForm } from './BackupCard';

const MIN_LENGTH = 6;

export function LockScreen() {
  const { status, setUp, unlock, unlockBiometric } = useSession();
  const isNew = status === 'new';
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [bio, setBio] = useState(false);
  const tried = useRef(false);

  const tryBio = async () => {
    setError('');
    if (!(await unlockBiometric())) setError(`${biometricName()} didn't unlock Lyfe. Use your passcode instead.`);
  };

  // Offer Face ID straight away when it's set up; fall back to the button if the browser wants a tap first.
  useEffect(() => {
    if (status !== 'locked') return;
    biometricEnabled().then((on) => {
      setBio(on);
      if (on && !tried.current) {
        tried.current = true;
        unlockBiometric().catch(() => {});
      }
    });
  }, [status, unlockBiometric]);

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
              : bio
                ? `Use ${biometricName()} or your passcode.`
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
          autoFocus={!bio}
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
        {bio && !isNew && (
          <button
            type="button"
            onClick={tryBio}
            className="press flex w-full items-center justify-center gap-2 rounded-full bg-surface py-3 font-semibold"
          >
            <ScanFace className="size-5" /> Unlock with {biometricName()}
          </button>
        )}
        <button disabled={busy || !code} className="press w-full rounded-full bg-ink py-3 font-semibold text-bg disabled:opacity-50">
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
