import { useEffect, useState } from 'react';
import { biometricAvailable, biometricEnabled, biometricName, disableBiometric, enableBiometric } from '../lib/biometric';
import { Card } from './Card';

const MESSAGES = {
  'wrong-passcode': "That passcode isn't right.",
  unsupported: "This browser can't use it for unlocking yet. On iPhone it needs iOS 18 or later.",
  cancelled: 'Cancelled. Nothing was changed.',
} as const;

export function BiometricCard() {
  const name = biometricName();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    biometricAvailable().then(setAvailable);
    biometricEnabled().then(setOn);
  }, []);

  if (available === null) return null;
  return (
    <Card title={`Unlock with ${name}`}>
      {!available ? (
        <p className="text-sm text-ink-2">This device doesn't offer {name} to web apps, so Lyfe will keep using your passcode.</p>
      ) : on ? (
        <>
          <p className="text-sm text-ink-2">
            On. Lyfe asks for {name} when it opens. Your passcode still works, and you'll need it after a restore.
          </p>
          <button
            type="button"
            onClick={async () => {
              await disableBiometric();
              setOn(false);
              setMsg('');
            }}
            className="press mt-3 w-full rounded-full border border-line py-2.5 text-sm font-semibold"
          >
            Turn off
          </button>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMsg('');
            const r = await enableBiometric(code);
            setBusy(false);
            if (r === 'ok') {
              setOn(true);
              setCode('');
            } else setMsg(MESSAGES[r]);
          }}
        >
          <p className="mb-3 text-sm text-ink-2">
            Skip typing your passcode. Your data stays encrypted: {name} releases a key held in your device's secure chip, and nothing is
            sent anywhere.
          </p>
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Passcode, to confirm it's you"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 outline-none focus:border-ember"
          />
          {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
          <button
            disabled={busy || !code}
            className="press mt-3 w-full rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
          >
            {busy ? 'Waiting for ' + name + '…' : `Turn on ${name}`}
          </button>
        </form>
      )}
    </Card>
  );
}
