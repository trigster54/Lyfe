import { Row } from '../../ui/List';
import { AskClaude } from '../../ui/AskClaude';
import { nutritionPrompt } from '../../lib/coach';
import { Dial } from '../../ui/Dial';
import { Tabs } from '../../ui/Tabs';
import { useCallback, useEffect, useState } from 'react';
import { Apple, Plus, Refrigerator, Trash2 } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card, PageHeader } from '../../ui/Card';
import { getCache, type WhoopDay } from '../health/whoop';
import { Link, useSearchParams } from 'react-router-dom';
import { AddFood } from './AddFood';
import { PantryTab, usePantry } from './Pantry';
import { PlanTab } from './Plan';
import { ShoppingTab } from './Shopping';
import { expiringSoon } from './pantry';
import { ProfileForm } from './ProfileForm';
import { MEALS, addEntry, getDay, getProfile, mealForNow, removeEntry, totals, type DayLog } from './store';
import { computeTargets, suggestions, type Profile, type Targets, type Totals } from './targets';

const GOAL_LABEL = {
  cut: 'losing fat',
  recomp: 'losing fat and building muscle',
  maintain: 'maintaining',
  bulk: 'building muscle',
} as const;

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
  const over = value > max * 1.05;
  return (
    <Dial
      pct={max > 0 ? value / max : 0}
      colour={over ? 'var(--danger)' : 'var(--food)'}
      size={size}
      label={`${Math.round(value)} of ${max} kcal`}
    >
      <span className="num font-extrabold" style={{ fontSize: size / 4.6 }}>
        {Math.round(value)}
      </span>
      <span className="text-[10px] text-ink-2">{size < 90 ? 'kcal' : `of ${max}`}</span>
    </Dial>
  );
}

export { useNutrition };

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

function LogView() {
  const { vault, date, profile, setProfile, log, setLog, days, targets, eaten } = useNutrition();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);

  if (profile === null) return <p className="text-sm text-ink-2">Loading…</p>;

  if (!profile || editing)
    return (
      <>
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
      <div className="space-y-4">
        {targets && <TargetsCard targets={targets} eaten={eaten} tips={tips} />}

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="press flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3 font-semibold text-bg"
        >
          <Plus size={18} /> Add food
        </button>
        {targets && <AskClaude label="Ask Claude what to eat" build={nutritionPrompt} tint="var(--food)" />}

        <section className="overflow-hidden rounded-2xl bg-surface [&>*+*]:border-t [&>*+*]:border-white/[0.06]">
          {MEALS.map((m) => {
            const items = log.entries.filter((e) => e.meal === m.id);
            const t = totals(items);
            return (
              <div key={m.id} className="px-4 py-3">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-[15px] font-semibold">{m.label}</h3>
                  <span className="num text-[13px] text-ink-2">{items.length ? `${Math.round(t.kcal)} kcal` : '–'}</span>
                </div>
                {items.length > 0 && (
                  <ul className="mt-1">
                    {items.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 py-1.5">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm">{e.name}</div>
                          <div className="num text-xs text-ink-2">
                            {e.grams ? `${e.grams} g · ` : ''}
                            {Math.round(e.kcal)} kcal · P {Math.round(e.protein)} · C {Math.round(e.carbs)} · F {Math.round(e.fat)}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${e.name}`}
                          onClick={async () => setLog(await removeEntry(vault, date, e.id))}
                          className="-mr-2 rounded-lg p-2 text-ink-2/60 hover:text-danger"
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>

        <button type="button" onClick={() => setEditing(true)} className="w-full text-center text-sm text-ink-2 underline">
          Edit goal and profile ({GOAL_LABEL[profile.goal]})
        </button>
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

const TABS = [
  { id: 'log', label: 'Log' },
  { id: 'plan', label: 'Plan' },
  { id: 'pantry', label: 'Pantry' },
  { id: 'shop', label: 'Shop' },
] as const;
type Tab = (typeof TABS)[number]['id'];

function NutritionScreen() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'log';
  return (
    <>
      <PageHeader title="Nutrition" subtitle="Fuel that matches your day" />
      <Tabs tabs={TABS} value={tab} onChange={(id) => setParams(id === 'log' ? {} : { tab: id }, { replace: true })} />
      {tab === 'log' && <LogView />}
      {tab === 'plan' && <PlanTab />}
      {tab === 'pantry' && <PantryTab />}
      {tab === 'shop' && <ShoppingTab />}
    </>
  );
}

function NutritionCard() {
  const { profile, targets, eaten } = useNutrition();
  const { items } = usePantry();
  if (profile === null) return null;
  const soon = items ? expiringSoon(items, todayId()) : [];
  return (
    <>
      <Row
        to="/nutrition"
        icon={Apple}
        tint="var(--food)"
        title="Protein"
        detail={targets ? `${Math.max(0, Math.round(targets.kcal - eaten.kcal))} kcal left today` : 'Set up your targets'}
        value={targets ? `${Math.round(eaten.protein)}/${targets.protein} g` : undefined}
      />
      {soon.length > 0 && (
        <Row
          to="/nutrition?tab=pantry"
          icon={Refrigerator}
          tint="var(--food)"
          title="Use up soon"
          detail={soon.map((i) => i.name).join(', ')}
          value={soon.length}
        />
      )}
    </>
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
