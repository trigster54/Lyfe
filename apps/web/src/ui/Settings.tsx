import { useState } from 'react';
import { changePasscode } from '../lib/crypto';
import { getWrappedKey, setWrappedKey, wipe } from '../lib/vault';
import { BackupCard } from './BackupCard';
import { SyncCard } from './SyncCard';
import { BiometricCard } from './BiometricCard';
import { Card, PageHeader } from './Card';

export function Settings() {
  const [oldCode, setOld] = useState('');
  const [newCode, setNew] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmWipe, setConfirmWipe] = useState('');
  const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-ember';

  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-4">
        <BiometricCard />
        <SyncCard />
        <BackupCard />
        <Card title="Change passcode">
          <div className="space-y-2">
            <input
              className={input}
              type="password"
              placeholder="Current passcode"
              value={oldCode}
              onChange={(e) => setOld(e.target.value)}
            />
            <input
              className={input}
              type="password"
              placeholder="New passcode (6+ characters)"
              value={newCode}
              onChange={(e) => setNew(e.target.value)}
            />
            <button
              className="press rounded-full bg-ink px-4 py-2 font-semibold text-bg disabled:opacity-50"
              disabled={newCode.length < 6 || !oldCode}
              onClick={async () => {
                const w = await getWrappedKey();
                const next = w && (await changePasscode(w, oldCode, newCode));
                if (!next) return setMsg('Current passcode is wrong.');
                await setWrappedKey(next);
                setOld('');
                setNew('');
                setMsg('Passcode changed.');
              }}
            >
              Change passcode
            </button>
            {msg && <p className="text-sm text-ink-2">{msg}</p>}
          </div>
        </Card>
        <Card title="Erase this device">
          <p className="mb-2 text-sm text-ink-2">
            Deletes all Lyfe data stored on this device. This cannot be undone. Type ERASE to confirm.
          </p>
          <div className="flex gap-2">
            <input className={input} value={confirmWipe} onChange={(e) => setConfirmWipe(e.target.value)} placeholder="ERASE" />
            <button
              className="rounded-xl bg-danger px-4 py-2 font-semibold text-white disabled:opacity-50"
              disabled={confirmWipe !== 'ERASE'}
              onClick={async () => {
                await wipe();
                location.reload();
              }}
            >
              Erase
            </button>
          </div>
        </Card>
        <p className="text-center text-xs text-ink-2">
          <a href="/privacy" className="underline">
            Privacy policy
          </a>
        </p>
      </div>
    </>
  );
}
