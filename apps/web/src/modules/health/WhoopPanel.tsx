import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useVault } from '../../core/session';
import { Card } from '../../ui/Card';
import {
  WhoopNotConnected,
  claimSession,
  disconnect,
  getCache,
  getSession,
  pendingPair,
  recoveryBand,
  startConnect,
  sync,
  type WhoopCache,
  type WhoopDay,
} from './whoop';

type State = 'loading' | 'disconnected' | 'connecting' | 'connected';

const BAND_COLOUR = { green: 'var(--health)', yellow: 'var(--food)', red: 'var(--danger)' } as const;

/** Shared WHOOP state for the Health screen and the Today card. */
export function useWhoop() {
  const vault = useVault();
  const [state, setState] = useState<State>('loading');
  const [cache, setCache] = useState<WhoopCache | undefined>();
  const [error, setError] = useState('');

  const refresh = useCallback(
    async (force = false) => {
      setError('');
      try {
        const c = await sync(vault, force ? 0 : undefined);
        setCache(c);
      } catch (e) {
        if (e instanceof WhoopNotConnected) {
          await disconnect(vault);
          setState('disconnected');
          setError('WHOOP needs reconnecting.');
        } else setError("Couldn't reach WHOOP. Showing your last saved data.");
      }
    },
    [vault],
  );

  // Initial load.
  useEffect(() => {
    (async () => {
      setCache(await getCache(vault));
      if (await getSession(vault)) {
        setState('connected');
        await refresh();
      } else setState(pendingPair() ? 'connecting' : 'disconnected');
    })();
  }, [vault, refresh]);

  // While connecting, poll the backend for the session (up to 10 minutes).
  useEffect(() => {
    if (state !== 'connecting') return;
    let stop = false;
    (async () => {
      for (let i = 0; i < 200 && !stop; i++) {
        try {
          if (await claimSession(vault)) {
            if (stop) return;
            setState('connected');
            await refresh(true);
            return;
          }
        } catch {
          /* offline: keep trying */
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (!stop) setState('disconnected');
    })();
    return () => {
      stop = true;
    };
  }, [state, vault, refresh]);

  const connect = () => {
    window.open(startConnect(), '_blank', 'noopener');
    setState('connecting');
  };

  return { state, cache, error, refresh, vault, setState, setCache, connect };
}

function Stat({ label, value, unit }: { label: string; value?: number; unit?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 px-2 py-2 text-center">
      <div className="text-lg font-bold">
        {value ?? '–'}
        {value != null && unit && <span className="ml-0.5 text-xs font-normal text-ink-2">{unit}</span>}
      </div>
      <div className="text-xs text-ink-2">{label}</div>
    </div>
  );
}

export function RecoveryRing({ value, size = 88 }: { value?: number; size?: number }) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  const colour = value != null ? BAND_COLOUR[recoveryBand(value)] : 'var(--line)';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Recovery ${value ?? 'unknown'}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={colour}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${((value ?? 0) / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size / 4} fontWeight="700" fill="var(--ink)">
        {value != null ? `${value}%` : '–'}
      </text>
    </svg>
  );
}

function WeekBars({ days }: { days: WhoopDay[] }) {
  const week = days.slice(0, 7).reverse();
  return (
    <div className="flex h-20 items-end gap-1.5" aria-label="Recovery, last 7 days">
      {week.map((d) => (
        <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
          <div
            className="w-full rounded-md"
            style={{ height: `${Math.max(4, ((d.recovery ?? 0) / 100) * 56)}px`, background: d.recovery != null ? BAND_COLOUR[recoveryBand(d.recovery)] : 'var(--line)' }}
            title={`${d.date}: ${d.recovery ?? '–'}%`}
          />
          <span className="text-[10px] text-ink-2">{new Date(d.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>
        </div>
      ))}
    </div>
  );
}

export function WhoopPanel() {
  const { state, cache, error, refresh, vault, setState, setCache, connect } = useWhoop();
  const [busy, setBusy] = useState(false);
  const today = cache?.days[0];

  if (state === 'loading') return <Card title="WHOOP" tint="var(--health)"><p className="text-sm text-ink-2">Loading…</p></Card>;

  if (state !== 'connected') {
    return (
      <Card title="WHOOP" tint="var(--health)">
        <p className="mb-3 text-sm text-ink-2">
          {state === 'connecting'
            ? 'Finish signing in to WHOOP, then come back here. This will update by itself.'
            : 'Connect WHOOP to see recovery, sleep, strain and HRV here.'}
        </p>
        {error && <p className="mb-3 text-sm text-danger">{error}</p>}
        <button onClick={connect} className="w-full rounded-xl bg-health py-2.5 font-semibold text-[#1b1d23]">
          {state === 'connecting' ? 'Open WHOOP sign-in again' : 'Connect WHOOP'}
        </button>
      </Card>
    );
  }

  return (
    <Card
      title="WHOOP"
      tint="var(--health)"
      action={
        <button
          aria-label="Refresh WHOOP data"
          onClick={async () => {
            setBusy(true);
            await refresh(true);
            setBusy(false);
          }}
          className="text-ink-2"
        >
          <RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      {!today ? (
        <p className="text-sm text-ink-2">No WHOOP data yet. It appears after your next scored sleep.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <RecoveryRing value={today.recovery} />
            <div className="grid flex-1 grid-cols-2 gap-2">
              <Stat label="HRV" value={today.hrv} unit="ms" />
              <Stat label="Resting HR" value={today.restingHr} unit="bpm" />
              <Stat label="Sleep" value={today.sleepHours} unit="h" />
              <Stat label="Strain" value={today.strain} />
            </div>
          </div>
          <WeekBars days={cache!.days} />
        </div>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <div className="mt-3 flex justify-between text-xs text-ink-2">
        <span>{cache ? `Updated ${new Date(cache.syncedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
        <button
          onClick={async () => {
            await disconnect(vault);
            setCache(undefined);
            setState('disconnected');
          }}
          className="underline"
        >
          Disconnect
        </button>
      </div>
    </Card>
  );
}
