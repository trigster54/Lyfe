import { Row } from '../../ui/List';
import { Dial } from '../../ui/Dial';
import { Tabs } from '../../ui/Tabs';
import { useCallback, useEffect, useState } from 'react';
import { Apple, ChevronRight, Plus, Refrigerator, Sparkles, Trash2 } from 'lucide-react';
import type { LyfeModule } from '../../core/modules';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card, PageHeader } from '../../ui/Card';
import { getCache, type WhoopDay } from '../health/whoop';
import { Link, useSearchParams } from 'react-router-dom';
import { AddFood } from './AddFood';
import { FoodChat } from './FoodChat';
import { PantryTab, usePantry } from './Pantry';
import { PlanTab } from './Plan';
import { ShoppingTab } from './Shopping';
import { expiringSoon } from './pantry';
import { ProfileForm } from './ProfileForm';
import { MEALS, addEntry, getDay, getProfile, mealForNow, removeEntry, totals, type DayLog } from './store';
import { balance, computeTargets, suggestions, type Profile, type Targets, type Totals } from './targets';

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

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

/** Eaten against what WHOOP says you burn, so a cut or recomp stays an actual deficit. */
function BalanceCard({ targets, eaten }: { targets: Targets; eaten: Totals }) {
  const b = balance(targets, eaten);
  const left = targets.kcal - eaten.kcal;
  const status = {
    deficit: { colour: 'var(--health)', text: `In a deficit. Eating to target keeps you ${fmt(b.planned)} kcal under your burn.` },
    'on-track': { colour: 'var(--food)', text: `Past your target, but still ${fmt(-b.endOfDay)} kcal under your burn.` },
    surplus: { colour: 'var(--danger)', text: `${fmt(b.endOfDay)} kcal over your burn today, so no deficit.` },
  }[b.state];
  const max = Math.max(targets.projected, eaten.kcal) || 1;
  return (
    <Card title="Calorie deficit">
      <div className="display num text-[34px] leading-none font-semibold">
        {fmt(Math.abs(left))}
        <span className="ml-1.5 text-[15px] font-medium text-ink-2">kcal {left >= 0 ? 'left' : 'over target'}</span>
      </div>
      <p className="mt-2 flex gap-2 text-[13px]">
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: status.colour }} />
        {status.text}
      </p>
      <div className="relative mt-4 h-2.5 rounded-full bg-white/10" aria-hidden>
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700"
          style={{ width: `${(Math.min(eaten.kcal, max) / max) * 100}%`, background: status.colour }}
        />
        <div className="absolute -inset-y-1 w-0.5 rounded bg-ink" style={{ left: `${(targets.kcal / max) * 100}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-2">
        <span>0</span>
        <span>Burn {fmt(targets.projected)}</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
        <div>
          <dt className="text-ink-2">Eaten</dt>
          <dd className="num text-[16px] font-semibold">{fmt(eaten.kcal)}</dd>
        </div>
        <div>
          <dt className="text-ink-2">Target</dt>
          <dd className="num text-[16px] font-semibold">{fmt(targets.kcal)}</dd>
        </div>
        <div>
          <dt className="text-ink-2">{targets.burnedSoFar != null ? 'Burned so far' : 'Expected burn'}</dt>
          <dd className="num text-[16px] font-semibold">{fmt(targets.burnedSoFar ?? targets.projected)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-ink-2">
        {targets.basis !== 'whoop'
          ? 'Burn is estimated from your profile. Wear WHOOP for 3 days to use your real burn.'
          : targets.burnedSoFar != null && targets.projected > targets.burn
            ? `Busy day: WHOOP has ${fmt(targets.burnedSoFar)} kcal burned already, so you're expected to reach about ${fmt(targets.projected)} by bedtime (your average is ${fmt(targets.burn)}). Your target went up to match.`
            : `Your burn is your WHOOP average of ${fmt(targets.burn)} kcal over ${targets.days} days. It goes up automatically on days you burn more.`}
      </p>
    </Card>
  );
}

function TargetsCard({ targets, eaten, tips }: { targets: Targets; eaten: Totals; tips: string[] }) {
  return (
    <Card title="Macros" tint="var(--food)">
      <div className="flex items-center gap-4">
        <Ring value={eaten.kcal} max={targets.kcal} />
        <div className="flex-1 space-y-2.5">
          <MacroBar label="Protein" value={eaten.protein} max={targets.protein} />
          <MacroBar label="Carbs" value={eaten.carbs} max={targets.carbs} />
          <MacroBar label="Fat" value={eaten.fat} max={targets.fat} />
        </div>
      </div>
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
        {targets && <BalanceCard targets={targets} eaten={eaten} />}
        {targets && <TargetsCard targets={targets} eaten={eaten} tips={tips} />}

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="press flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3 font-semibold text-bg"
        >
          <Plus size={18} /> Add food
        </button>
        <Link to="/nutrition?tab=ask" replace className="press flex min-h-[60px] w-full items-center gap-3 panel px-4 py-3 text-left">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-food/15 text-food">
            <Sparkles className="size-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Ask about food</span>
            <span className="block truncate text-[13px] text-ink-2">Meal plans, fridge ideas, snacks, swaps</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-ink-2/50" />
        </Link>

        <section className="overflow-hidden panel [&>*+*]:border-t [&>*+*]:border-white/[0.06]">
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
                          {e.items && (
                            <div className="truncate text-xs text-ink-2">
                              {e.items.map((i) => `${i.grams} g ${(i.name.split(',')[0] ?? i.name).toLowerCase()}`).join(' · ')}
                            </div>
                          )}
                          <div className="num text-xs text-ink-2">
                            {e.grams && !e.items ? `${e.grams} g · ` : ''}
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
  { id: 'ask', label: 'Ask' },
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
      {tab === 'ask' && <FoodChat />}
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
