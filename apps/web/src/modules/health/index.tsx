import { useEffect, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { useSearchParams } from 'react-router-dom';
import { Card, PageHeader } from '../../ui/Card';
import { PlanTab } from './SafetyPlan';
import { PtsdTab } from './PtsdLog';
import { CHECKIN, SCALES, type CheckIn } from './checkin';
import { RecoveryRing, WhoopPanel, useWhoop } from './WhoopPanel';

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

const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'ptsd', label: 'PTSD' },
  { id: 'plan', label: 'Crisis plan' },
] as const;
type Tab = (typeof TABS)[number]['id'];

function HealthScreen() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'today') as Tab;
  return (
    <>
      <PageHeader title="Health" subtitle="Recovery, sleep and how you're feeling" />
      <div role="tablist" className="mb-4 grid grid-cols-3 rounded-xl bg-surface-2 p-1 text-sm">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'today' ? {} : { tab: t.id }, { replace: true })}
            className={`rounded-lg py-1.5 ${tab === t.id ? 'bg-surface font-semibold shadow-sm' : 'text-ink-2'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'today' && (
        <div className="space-y-4">
          <WhoopPanel />
          <CheckInForm />
        </div>
      )}
      {tab === 'ptsd' && <PtsdTab />}
      {tab === 'plan' && <PlanTab />}
    </>
  );
}

function RecoveryCard() {
  const { state, cache } = useWhoop();
  if (state !== 'connected') return null;
  const today = cache?.days[0];
  return (
    <Card title="Recovery" tint="var(--health)">
      <div className="flex items-center gap-4">
        <RecoveryRing value={today?.recovery} size={72} />
        <div className="text-sm">
          <div>
            Sleep <b>{today?.sleepHours ?? '–'} h</b>
          </div>
          <div>
            HRV <b>{today?.hrv ?? '–'} ms</b>
          </div>
          <div>
            Strain <b>{today?.strain ?? '–'}</b>
          </div>
        </div>
      </div>
    </Card>
  );
}

function HealthCard() {
  const { value } = useTodayCheckIn();
  return (
    <>
    <RecoveryCard />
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
    </>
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
