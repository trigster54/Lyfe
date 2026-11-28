import { useCallback, useEffect, useState } from 'react';
import { Apple, Plus, Trash2 } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card, ComingSoon, PageHeader } from '../../ui/Card';
import { getCache, type WhoopDay } from '../health/whoop';
import { AddFood } from './AddFood';
import { ProfileForm } from './ProfileForm';
import { MEALS, addEntry, getDay, getProfile, mealForNow, removeEntry, totals, type DayLog } from './store';
import { computeTargets, suggestions, type Profile, type Targets, type Totals } from './targets';

const GOAL_LABEL = { cut: 'losing fat', recomp: 'losing fat and building muscle', maintain: 'maintaining', bulk: 'building muscle' } as const;

/** Loads profile, today's log and WHOOP days, and derives targets. */
function useNutrition() {
  const vault = useVault();
  const [profile, setProfile] = useState<Profile | undefined | null>(null); // null = loading
  const [log, setLog] = useState<DayLog>({ entries: [] });
  const [days, setDays] = useState<WhoopDay[]>([]);
  const date = todayId();

  const reload = useCallback(async () => {
    const [p, l, c] = await Promise.all([getProfile(vault), getDay(vault, date), getCache(vault)]);
    setProfile(p ?? undefined);
    setLog(l);
    setDays(c?.days ?? []);
  }, [vault, date]);

  useEffect(() => {
    reload();
  }, [reload]);

  const targets: Targets | undefined = profile ? computeTargets(profile, days, date) : undefined;
  const eaten = totals(log.entries);
  return { vault, date, profile, setProfile, log, setLog, days, targets, eaten };
}

function Ring({ value, max, size = 96 }: { value: number; max: number; size?: number }) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(value / max, 1) : 0;
  const over = value > max * 1.05;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${Math.round(value)} of ${max} kcal`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={8} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={over ? 'var(--danger)' : 'var(--food)'}
        strokeWidth={8}
        strokeLinecap="round"
        strokeDasharray={`${c * pct} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="46%" textAnchor="middle" className="fill-ink text-lg font-bold" dominantBaseline="middle">
        {Math.round(value)}
      </text>
      <text x="50%" y="66%" textAnchor="middle" className="fill-ink-2 text-[10px]" dominantBaseline="middle">
        {size < 90 ? 'kcal' : `of ${max} kcal`}
      </text>
    </svg>
  );
}

function MacroBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-ink-2">
          {Math.round(value)} / {max} g
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-food" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function TargetsCard({ targets, eaten, tips }: { targets: Targets; eaten: Totals; tips: string[] }) {
  return (
    <Card title="Today" tint="var(--food)">
      <div className="flex items-center gap-4">
        <Ring value={eaten.kcal} max={targets.kcal} />
        <div className="flex-1 space-y-2.5">
          <MacroBar label="Protein" value={eaten.protein} max={targets.protein} />
          <MacroBar label="Carbs" value={eaten.carbs} max={targets.carbs} />
          <MacroBar label="Fat" value={eaten.fat} max={targets.fat} />
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-2">
        {targets.basis === 'whoop'
          ? `Based on your WHOOP average burn of ${targets.burn} kcal over ${targets.days} days.`
          : `Estimated burn of ${targets.burn} kcal from your profile. Wear WHOOP for 3 days to personalise it.`}
      </p>
      {tips.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          {tips.map((t) => (
            <li key={t} className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-food" />
              {t}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function NutritionScreen() {
  const { vault, date, profile, setProfile, log, setLog, days, targets, eaten } = useNutrition();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);

  if (profile === null) return <p className="text-sm text-ink-2">Loading…</p>;

  if (!profile || editing)
    return (
      <>
        <PageHeader title="Nutrition" subtitle={profile ? 'Edit your profile' : 'A few details to set your daily targets'} />
        <ProfileForm
          initial={profile}
          onSaved={(p) => {
            setProfile(p);
            setEditing(false);
          }}
          onCancel={profile ? () => setEditing(false) : undefined}
        />
      </>
    );

  const tips = targets ? suggestions(targets, eaten, days[0]?.date === date ? days[0] : undefined) : [];

  return (
    <>
      <PageHeader title="Nutrition" subtitle="Fuel that matches your day" />
      <div className="space-y-4">
        {targets && <TargetsCard targets={targets} eaten={eaten} tips={tips} />}

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-food py-3 font-semibold text-[#1b1d23]"
        >
          <Plus size={18} /> Add food
        </button>

        {MEALS.map((m) => {
          const items = log.entries.filter((e) => e.meal === m.id);
          const t = totals(items);
          return (
            <Card key={m.id} title={m.label} action={items.length ? <span className="text-xs text-ink-2">{Math.round(t.kcal)} kcal</span> : undefined}>
              {items.length === 0 ? (
                <p className="text-sm text-ink-2">Nothing logged.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {items.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{e.name}</div>
                        <div className="text-xs text-ink-2">
                          {e.grams ? `${e.grams} g · ` : ''}
                          {Math.round(e.kcal)} kcal · P {Math.round(e.protein)} · C {Math.round(e.carbs)} · F {Math.round(e.fat)}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${e.name}`}
                        onClick={async () => setLog(await removeEntry(vault, date, e.id))}
                        className="rounded-lg p-2 text-ink-2 hover:text-danger"
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}

        <button type="button" onClick={() => setEditing(true)} className="w-full text-center text-sm text-ink-2 underline">
          Edit goal and profile ({GOAL_LABEL[profile.goal]})
        </button>

        <ComingSoon
          phase={2}
          features={[
            'Pantry with best-before dates and use-it-up reminders',
            'Meal plans that use what expires soonest, plus a shopping list',
          ]}
        />
      </div>

      {adding && (
        <AddFood
          meal={mealForNow()}
          onClose={() => setAdding(false)}
          onAdd={async (e, f) => {
            setLog(await addEntry(vault, date, e, f));
            setAdding(false);
          }}
        />
      )}
    </>
  );
}

function NutritionCard() {
  const { profile, targets, eaten } = useNutrition();
  if (profile === null) return null;
  return (
    <Card title="Nutrition" tint="var(--food)">
      {!targets ? (
        <p className="text-sm text-ink-2">Set up your profile in Food to get daily targets.</p>
      ) : (
        <div className="flex items-center gap-4">
          <Ring value={eaten.kcal} max={targets.kcal} size={72} />
          <div className="text-sm">
            <div>
              Protein <b>{Math.round(eaten.protein)}</b> / {targets.protein} g
            </div>
            <div>
              Carbs <b>{Math.round(eaten.carbs)}</b> / {targets.carbs} g
            </div>
            <div>
              Fat <b>{Math.round(eaten.fat)}</b> / {targets.fat} g
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

export const nutrition: LyfeModule = {
  id: 'nutrition',
  name: 'Nutrition',
  shortName: 'Food',
  icon: Apple,
  tint: 'var(--food)',
  phase: 1,
  primary: true,
  Screen: NutritionScreen,
  OverviewCard: NutritionCard,
};
