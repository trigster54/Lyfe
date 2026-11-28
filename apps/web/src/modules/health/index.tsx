import { useEffect, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card, ComingSoon, PageHeader } from '../../ui/Card';
import { CHECKIN, SCALES, type CheckIn } from './checkin';

function useTodayCheckIn() {
  const vault = useVault();
  const [value, setValue] = useState<CheckIn | undefined | null>(null); // null = loading
  useEffect(() => {
    vault.get<CheckIn>(CHECKIN, todayId()).then(setValue);
  }, [vault]);
  const save = async (c: CheckIn) => {
    await vault.put(CHECKIN, todayId(), c);
    setValue(c);
  };
  return { value, save };
}

function CheckInForm() {
  const { value, save } = useTodayCheckIn();
  const [draft, setDraft] = useState<CheckIn>({ mood: 3, energy: 3, stress: 3 });
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (value) setDraft(value);
  }, [value]);

  return (
    <Card title="Today's check-in" tint="var(--health)">
      <div className="space-y-4">
        {SCALES.map((s) => (
          <div key={s.key}>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="font-medium">{s.label}</span>
              <span className="text-ink-2">{draft[s.key]} / 5</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${s.label} ${n}`}
                  onClick={() => {
                    setDraft({ ...draft, [s.key]: n });
                    setSaved(false);
                  }}
                  className={`h-9 rounded-lg border text-sm ${
                    draft[s.key] === n ? 'border-health bg-health/15 font-semibold' : 'border-line bg-surface-2'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-ink-2">
              <span>{s.low}</span>
              <span>{s.high}</span>
            </div>
          </div>
        ))}
        <textarea
          className="w-full rounded-xl border border-line bg-surface-2 p-3 text-sm outline-none focus:border-health"
          rows={3}
          placeholder="Anything worth noting today? (private, encrypted)"
          value={draft.note ?? ''}
          onChange={(e) => {
            setDraft({ ...draft, note: e.target.value });
            setSaved(false);
          }}
        />
        <button
          type="button"
          onClick={async () => {
            await save(draft);
            setSaved(true);
          }}
          className="w-full rounded-xl bg-health py-2.5 font-semibold text-[#1b1d23]"
        >
          {saved ? 'Saved' : value ? 'Update check-in' : 'Save check-in'}
        </button>
      </div>
    </Card>
  );
}

function HealthScreen() {
  return (
    <>
      <PageHeader title="Health" subtitle="Recovery, sleep and how you're feeling" />
      <div className="space-y-4">
        <CheckInForm />
        <ComingSoon
          phase={1}
          features={[
            'WHOOP recovery, HRV, resting heart rate, sleep and strain',
            'PTSD tracking: symptoms, triggers, nightmares and a weekly self-check',
            'Your crisis plan, one tap away',
            'Trends that link how you feel to sleep and recovery',
          ]}
        />
      </div>
    </>
  );
}

function HealthCard() {
  const { value } = useTodayCheckIn();
  return (
    <Card title="Wellbeing" tint="var(--health)">
      {value === null ? (
        <p className="text-sm text-ink-2">Loading…</p>
      ) : value ? (
        <div className="grid grid-cols-3 gap-2 text-center">
          {SCALES.map((s) => (
            <div key={s.key} className="rounded-xl bg-surface-2 py-2">
              <div className="text-xl font-bold">{value[s.key]}</div>
              <div className="text-xs text-ink-2">{s.label}</div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-2">No check-in yet today. Open Health to log one.</p>
      )}
    </Card>
  );
}

export const health: LyfeModule = {
  id: 'health',
  name: 'Health',
  shortName: 'Health',
  icon: HeartPulse,
  tint: 'var(--health)',
  phase: 1,
  primary: true,
  Screen: HealthScreen,
  OverviewCard: HealthCard,
};
