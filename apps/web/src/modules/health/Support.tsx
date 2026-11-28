import { useEffect, useState } from 'react';
import { MessageSquare, Phone } from 'lucide-react';
import { SUPPORT_LINES } from './ptsd';

/** UK support lines as tap-to-call / tap-to-text rows. */
export function SupportLines() {
  return (
    <ul className="space-y-2">
      {SUPPORT_LINES.map((l) => {
        const href = 'sms' in l ? `sms:${l.sms}&body=SHOUT` : `tel:${l.tel}`;
        const Icon = 'sms' in l ? MessageSquare : Phone;
        return (
          <li key={l.name}>
            <a href={href} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-health/20 text-health">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{l.name}</span>
                <span className="block text-xs text-ink-2">{l.detail}</span>
              </span>
              <span className="text-sm font-semibold">{l.display}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

const PHASES = ['Breathe in', 'Hold', 'Breathe out', 'Hold'];

/** Box breathing: four seconds each for in, hold, out, hold. */
export function BoxBreathing() {
  const [running, setRunning] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  const phase = Math.floor(tick / 4) % 4;
  const count = 4 - (tick % 4);
  const scale = phase === 0 ? 0.6 + 0.1 * (tick % 4) : phase === 1 ? 1 : phase === 2 ? 1 - 0.1 * (tick % 4) : 0.6;
  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="flex size-36 items-center justify-center">
        <div
          className="flex size-36 items-center justify-center rounded-2xl bg-health/20 transition-transform duration-1000 ease-linear"
          style={{ transform: `scale(${running ? scale : 0.8})` }}
        >
          <div className="text-center">
            <div className="text-sm font-semibold">{running ? PHASES[phase] : 'Box breathing'}</div>
            {running && <div className="text-2xl font-bold">{count}</div>}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          setTick(0);
          setRunning(!running);
        }}
        className="rounded-xl border border-line px-4 py-2 text-sm"
      >
        {running ? 'Stop' : 'Start'}
      </button>
    </div>
  );
}

const SENSES = [
  { n: 5, text: 'things you can see' },
  { n: 4, text: 'things you can feel or touch' },
  { n: 3, text: 'things you can hear' },
  { n: 2, text: 'things you can smell' },
  { n: 1, text: 'thing you can taste' },
];

/** 5-4-3-2-1 grounding, one step at a time. */
export function Grounding() {
  const [step, setStep] = useState(0);
  const done = step >= SENSES.length;
  return (
    <div className="text-center">
      {done ? (
        <p className="py-3 text-sm">Well done. You're here, now, and you're safe in this moment. Take one more slow breath.</p>
      ) : (
        <p className="py-3">
          Name <b className="text-2xl">{SENSES[step]!.n}</b> {SENSES[step]!.text}.
        </p>
      )}
      <div className="flex justify-center gap-2">
        {step > 0 && (
          <button type="button" onClick={() => setStep(0)} className="rounded-xl border border-line px-4 py-2 text-sm">
            Start again
          </button>
        )}
        {!done && (
          <button
            type="button"
            onClick={() => setStep(step + 1)}
            className="press rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg"
          >
            Done, next
          </button>
        )}
      </div>
    </div>
  );
}
