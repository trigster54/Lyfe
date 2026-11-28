import { AskClaude } from '../../ui/AskClaude';
import { trainingPrompt } from '../../lib/coach';
import { useCallback, useEffect, useState } from 'react';
import { Check, Dumbbell, Minus, Plus, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LyfeModule } from '../../core/modules';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import type { Vault } from '../../lib/vault';
import { Card, PageHeader } from '../../ui/Card';
import { getCache } from '../health/whoop';
import { ClubToday, ClubWeek, timeRange, useClub } from './Club';
import { sessionsOn } from './club';
import {
  COACH,
  TEMPLATES,
  WEEKDAYS,
  band,
  isTrainingDay,
  nextDay,
  personalBests,
  suggest,
  volume,
  type DayTemplate,
  type ExerciseLog,
  type Programme,
  type Session,
  type Template,
} from './program';

import { PROGRAMME, SESSIONS } from './keys';

function useTraining() {
  const vault = useVault();
  const today = todayId();
  const [programme, setProgramme] = useState<Programme | undefined | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [recovery, setRecovery] = useState<number>();
  const reload = useCallback(async () => {
    const [p, rows, cache] = await Promise.all([vault.get<Programme>(PROGRAMME, 'me'), vault.list<Session>(SESSIONS), getCache(vault)]);
    setProgramme(p);
    setSessions(
      rows.map((r) => r.value).sort((a, b) => b.date.localeCompare(a.date) || (b.finishedAt ?? Infinity) - (a.finishedAt ?? Infinity)),
    );
    const d = cache?.days[0];
    setRecovery(d?.date === today ? d.recovery : undefined);
  }, [vault, today]);
  useEffect(() => {
    reload();
  }, [reload]);
  const template = programme ? TEMPLATES.find((t) => t.id === programme.templateId) : undefined;
  const active = sessions.find((s) => !s.finishedAt);
  const finished = sessions.filter((s) => s.finishedAt);
  return { vault, today, programme, setProgramme, template, sessions, finished, active, recovery, reload };
}

function historyFor(name: string, finished: Session[]): ExerciseLog[] {
  return finished.flatMap((s) => s.exercises.filter((e) => e.name === name));
}

function startSession(day: DayTemplate, finished: Session[], today: string, recovery?: number): Session {
  return {
    id: crypto.randomUUID(),
    date: today,
    dayId: day.id,
    dayName: day.name,
    recovery,
    exercises: day.exercises.map((spec) => ({
      name: spec.name,
      repMin: spec.repMin,
      repMax: spec.repMax,
      sets: suggest(spec, historyFor(spec.name, finished), recovery).sets,
    })),
  };
}

// --- Setup -------------------------------------------------------------------------

function Setup({ initial, onSave, onCancel }: { initial?: Programme; onSave: (p: Programme) => void; onCancel?: () => void }) {
  const [templateId, setTemplateId] = useState(initial?.templateId ?? 'fullbody');
  const [days, setDays] = useState<number[]>(initial?.weekdays ?? [0, 2, 4]);
  return (
    <Card title={initial ? 'Change programme' : 'Choose a programme'} tint="var(--train)">
      <div className="space-y-4 text-sm">
        <div className="space-y-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTemplateId(t.id);
                if (!initial) setDays(t.daysPerWeek === 4 ? [0, 1, 3, 4] : [0, 2, 4]);
              }}
              className={`w-full rounded-xl border p-3 text-left ${templateId === t.id ? 'border-train bg-train/15' : 'border-line'}`}
            >
              <div className="font-semibold">{t.name}</div>
              <div className="text-xs text-ink-2">{t.summary}</div>
            </button>
          ))}
        </div>
        <div>
          <div className="mb-1.5 font-medium">Training days</div>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-pressed={days.includes(i)}
                onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}
                className={`rounded-lg border py-2 text-xs ${days.includes(i) ? 'border-train bg-train/20 font-semibold' : 'border-line text-ink-2'}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-line py-2.5">
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={!days.length}
            onClick={() => onSave({ templateId, weekdays: days, startedAt: initial?.startedAt ?? todayId() })}
            className="flex-[2] rounded-xl bg-train py-2.5 font-semibold text-white disabled:opacity-50"
          >
            Save programme
          </button>
        </div>
      </div>
    </Card>
  );
}

// --- Logger ------------------------------------------------------------------------

function Stepper({ label, value, step, onChange }: { label: string; value: number; step: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`Less ${label}`}
        onClick={() => onChange(Math.max(0, Math.round((value - step) * 10) / 10))}
        className="rounded-md border border-line p-1"
      >
        <Minus className="size-3" />
      </button>
      <input
        aria-label={label}
        inputMode="decimal"
        className="w-12 rounded-md bg-surface-2 py-1 text-center text-sm"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
      />
      <button
        type="button"
        aria-label={`More ${label}`}
        onClick={() => onChange(Math.round((value + step) * 10) / 10)}
        className="rounded-md border border-line p-1"
      >
        <Plus className="size-3" />
      </button>
    </div>
  );
}

function Logger({
  session,
  template,
  finished,
  vault,
  onDone,
}: {
  session: Session;
  template: Template;
  finished: Session[];
  vault: Vault;
  onDone: () => void;
}) {
  const [s, setS] = useState(session);
  const save = async (next: Session) => {
    setS(next);
    await vault.put(SESSIONS, next.id, next);
  };
  const setSet = (ei: number, si: number, patch: Partial<Session['exercises'][number]['sets'][number]>) =>
    save({
      ...s,
      exercises: s.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) })),
    });
  const specs = template.days.find((d) => d.id === s.dayId)?.exercises ?? [];
  const doneSets = s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);

  return (
    <div className="space-y-4">
      {s.exercises.map((e, ei) => {
        const spec = specs.find((x) => x.name === e.name);
        const note = spec ? suggest(spec, historyFor(e.name, finished), s.recovery).note : '';
        return (
          <Card
            key={e.name}
            title={e.name}
            tint="var(--train)"
            action={
              <span className="text-xs text-ink-2">
                {e.repMin}–{e.repMax} {/seconds/i.test(e.name) ? 'sec' : 'reps'}
              </span>
            }
          >
            {note && <p className="-mt-1 mb-2 text-xs text-ink-2">{note}</p>}
            <ul className="space-y-1.5">
              {e.sets.map((set, si) => (
                <li key={si} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${set.done ? 'bg-train/15' : ''}`}>
                  <span className="w-5 text-xs text-ink-2">{si + 1}</span>
                  {(spec?.step ?? 1) > 0 && (
                    <>
                      <Stepper
                        label={`${e.name} set ${si + 1} kg`}
                        value={set.weight}
                        step={spec?.step || 2.5}
                        onChange={(weight) => setSet(ei, si, { weight })}
                      />
                      <span className="text-xs text-ink-2">kg</span>
                    </>
                  )}
                  <Stepper
                    label={`${e.name} set ${si + 1} ${/seconds/i.test(e.name) ? 'seconds' : 'reps'}`}
                    value={set.reps}
                    step={1}
                    onChange={(reps) => setSet(ei, si, { reps })}
                  />
                  <button
                    type="button"
                    aria-label={`Done ${e.name} set ${si + 1}`}
                    onClick={() =>
                      save({
                        ...s,
                        exercises: s.exercises.map((x, i) =>
                          i !== ei
                            ? x
                            : {
                                ...x,
                                // Ticking a set carries its weight to later sets still at 0.
                                sets: x.sets.map((y, j) =>
                                  j === si
                                    ? { ...y, done: !y.done }
                                    : j > si && !set.done && !y.done && y.weight === 0
                                      ? { ...y, weight: set.weight }
                                      : y,
                                ),
                              },
                        ),
                      })
                    }
                    className={`ml-auto rounded-full border p-1.5 ${set.done ? 'border-train bg-train text-white' : 'border-line text-ink-2'}`}
                  >
                    <Check className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                const last = e.sets[e.sets.length - 1] ?? { weight: 0, reps: e.repMin };
                save({
                  ...s,
                  exercises: s.exercises.map((x, i) => (i === ei ? { ...x, sets: [...x.sets, { ...last, done: false }] } : x)),
                });
              }}
              className="mt-2 text-xs text-train"
            >
              + Add set
            </button>
          </Card>
        );
      })}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={async () => {
            await vault.delete(SESSIONS, s.id);
            onDone();
          }}
          className="flex-1 rounded-xl border border-line py-2.5 text-sm"
        >
          Discard
        </button>
        <button
          type="button"
          disabled={doneSets === 0}
          onClick={async () => {
            await vault.put(SESSIONS, s.id, { ...s, finishedAt: Date.now() });
            onDone();
          }}
          className="flex-[2] rounded-xl bg-train py-2.5 font-semibold text-white disabled:opacity-50"
        >
          Finish workout
        </button>
      </div>
    </div>
  );
}

// --- Screen ------------------------------------------------------------------------

function CoachCard({ recovery }: { recovery?: number }) {
  const b = band(recovery);
  if (!b) return null;
  const c = COACH[b];
  const colour = b === 'green' ? 'var(--health)' : b === 'yellow' ? 'var(--food)' : 'var(--danger)';
  return (
    <Card title={`Coach · recovery ${recovery}%`} tint={colour}>
      <div className="text-sm">
        <div className="font-semibold">{c.title}</div>
        <p className="text-ink-2">{c.text}</p>
      </div>
    </Card>
  );
}

function TrainingScreen() {
  const { vault, today, programme, setProgramme, template, finished, active, recovery, reload } = useTraining();
  const [editing, setEditing] = useState(false);

  if (programme === null) return <p className="text-sm text-ink-2">Loading…</p>;

  if (editing)
    return (
      <>
        <PageHeader title="Training" subtitle="Gym programme" />
        <Setup
          initial={programme}
          onCancel={() => setEditing(false)}
          onSave={async (p) => {
            await vault.put(PROGRAMME, 'me', p);
            setProgramme(p);
            setEditing(false);
          }}
        />
      </>
    );

  if (active && template)
    return (
      <>
        <PageHeader title={active.dayName} subtitle="Tick each set as you finish it. Progress saves as you go." />
        <Logger session={active} template={template} finished={finished} vault={vault} onDone={reload} />
      </>
    );

  if (!programme || !template)
    return (
      <>
        <PageHeader title="Training" subtitle="Your club week and your coach" />
        <div className="space-y-4">
          <CoachCard recovery={recovery} />
          <AskClaude label="Ask Claude to coach me" build={trainingPrompt} tint="var(--train)" />
          <ClubToday recovery={recovery} />
          <Card title="Gym strength (optional)" tint="var(--train)">
            <p className="text-sm text-ink-2">
              Add one or two gym sessions a week alongside the pool to build muscle while you lose fat. Lyfe will plan the weights and
              adjust them to your recovery.
            </p>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-3 w-full rounded-xl border border-train py-2.5 text-sm font-semibold"
            >
              Add a gym programme
            </button>
          </Card>
          <ClubWeek />
        </div>
      </>
    );

  const day = nextDay(template, finished);
  const scheduled = isTrainingDay(programme, today);
  const doneToday = finished.some((s) => s.date === today);
  const pbs = personalBests(finished).slice(0, 5);

  return (
    <>
      <PageHeader title="Training" subtitle="Your club week and your coach" />
      <div className="space-y-4">
        <CoachCard recovery={recovery} />
        <AskClaude label="Ask Claude to coach me" build={trainingPrompt} tint="var(--train)" />
        <ClubToday recovery={recovery} />
        <Card title={`Gym · ${doneToday ? 'done for today' : scheduled ? 'today' : 'not today'}`} tint="var(--train)">
          <div className="text-sm">
            <div className="font-semibold">{doneToday ? 'Nice work. Recover well.' : `${scheduled ? '' : 'Next: '}${day.name}`}</div>
            <ul className="mt-1 text-ink-2">
              {day.exercises.map((e) => (
                <li key={e.name}>
                  {e.name}: {e.sets} × {e.repMin}–{e.repMax}
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={async () => {
              const s = startSession(day, finished, today, recovery);
              await vault.put(SESSIONS, s.id, s);
              await reload();
            }}
            className={`mt-3 w-full rounded-xl py-2.5 font-semibold ${scheduled && !doneToday ? 'bg-train text-white' : 'border border-line'}`}
          >
            {scheduled && !doneToday ? `Start ${day.name}` : `Start ${day.name} anyway`}
          </button>
        </Card>

        {pbs.length > 0 && (
          <Card title="Personal bests" tint="var(--train)">
            <ul className="space-y-1 text-sm">
              {pbs.map((p) => (
                <li key={p.name} className="flex items-center gap-2">
                  <Trophy className="size-3.5 text-food" />
                  <span className="flex-1">{p.name}</span>
                  <span>
                    {p.weight} kg × {p.reps}
                  </span>
                  <span className="w-20 text-right text-xs text-ink-2">≈{p.e1rm} kg 1RM</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {finished.length > 0 && (
          <Card title="Recent sessions">
            <ul className="divide-y divide-line text-sm">
              {finished.slice(0, 8).map((s) => (
                <li key={s.id} className="flex justify-between py-1.5">
                  <span>
                    {new Date(`${s.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                    {s.dayName}
                  </span>
                  <span className="text-ink-2">{Math.round(volume(s)).toLocaleString('en-GB')} kg</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <ClubWeek />

        <p className="text-center text-xs text-ink-2">
          Gym on {programme.weekdays.map((d) => WEEKDAYS[d]).join(', ')} ·{' '}
          <button type="button" onClick={() => setEditing(true)} className="underline">
            Change programme
          </button>
        </p>
      </div>
    </>
  );
}

function TrainingCard() {
  const { today, programme, template, finished, active, recovery } = useTraining();
  const { club, logs } = useClub();
  if (programme === null || !club) return null;
  const b = band(recovery);
  const todays = sessionsOn(club, today);
  const gymToday = programme && template && isTrainingDay(programme, today) && !finished.some((s) => s.date === today);
  return (
    <Card title="Training" tint="var(--train)">
      <Link to="/training" className="block space-y-1 text-sm">
        {active && <b>Gym workout in progress: {active.dayName}</b>}
        {todays.length ? (
          todays.map((s) => {
            const l = logs[`${today}:${s.id}`];
            return (
              <div key={s.id} className="flex justify-between gap-2">
                <span>
                  <b>{s.name}</b> <span className="text-ink-2">{timeRange(s)}</span>
                </span>
                {l && (
                  <span className="text-xs text-ink-2">
                    {l.status === 'done' ? 'Done' : l.status === 'missed' ? 'Missed' : 'Cancelled'}
                  </span>
                )}
              </div>
            );
          })
        ) : (
          <div>No club session today.</div>
        )}
        {gymToday && !active && (
          <div>
            Gym: <b>{nextDay(template!, finished).name}</b>
          </div>
        )}
        {b && (
          <div className="text-xs text-ink-2">
            {COACH[b].title}: recovery {recovery}%
          </div>
        )}
      </Link>
    </Card>
  );
}

export const training: LyfeModule = {
  id: 'training',
  name: 'Training',
  shortName: 'Train',
  icon: Dumbbell,
  tint: 'var(--train)',
  phase: 2,
  primary: true,
  Screen: TrainingScreen,
  OverviewCard: TrainingCard,
};
