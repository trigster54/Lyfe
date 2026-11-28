import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card } from '../../ui/Card';
import { addDays } from '../nutrition/pantry';
import {
  KINDS,
  acwr,
  clubAdvice,
  effort,
  load,
  matchWorkout,
  strainToEffort,
  whoopEffort,
  loadAdvice,
  loadOver,
  logKey,
  minutesBetween,
  sessionsOn,
  DEFAULT_CLUB,
  type ClubLog,
  type ClubSession,
} from './club';
import { WEEKDAYS, band } from './program';
import { getCache, sync, type WhoopWorkout } from '../health/whoop';

import { CLUB, CLUB_LOG } from './keys';

export function useClub() {
  const vault = useVault();
  const [club, setClub] = useState<ClubSession[] | null>(null);
  const [logs, setLogs] = useState<Record<string, ClubLog>>({});
  const reload = useCallback(async () => {
    const [c, rows] = await Promise.all([vault.get<ClubSession[]>(CLUB, 'schedule'), vault.list<ClubLog>(CLUB_LOG)]);
    setClub(c ?? DEFAULT_CLUB);
    setLogs(Object.fromEntries(rows.map((r) => [r.id, r.value])));
  }, [vault]);
  useEffect(() => {
    reload();
  }, [reload]);
  const saveLog = async (key: string, l: ClubLog | null) => {
    if (l) await vault.put(CLUB_LOG, key, l);
    else await vault.delete(CLUB_LOG, key);
    setLogs((prev) => {
      const next = { ...prev };
      if (l) next[key] = l;
      else delete next[key];
      return next;
    });
  };
  const saveClub = async (c: ClubSession[]) => {
    await vault.put(CLUB, 'schedule', c);
    setClub(c);
  };
  return { club, logs, saveLog, saveClub };
}

const to12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h! + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h! < 12 ? 'am' : 'pm'}`;
};
export const timeRange = (s: ClubSession) => `${to12(s.start)}–${to12(s.end)}`;

function SessionRow({
  s,
  date,
  log,
  recovery,
  workout,
  onLog,
}: {
  s: ClubSession;
  date: string;
  log?: ClubLog;
  recovery?: number;
  workout?: WhoopWorkout;
  onLog: (l: ClubLog | null) => void;
}) {
  const [rating, setRating] = useState(false);
  const advice = date === todayId() ? clubAdvice(s, band(recovery)) : null;
  const btn = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs ${on ? 'border-train bg-train/20 font-semibold' : 'border-line text-ink-2'}`;
  return (
    <li className="space-y-2 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{s.name}</span>
        <span className="text-xs text-ink-2">{timeRange(s)}</span>
      </div>
      {advice && <p className="text-xs text-ink-2">{advice}</p>}
      <div className="flex gap-1.5">
        <button
          type="button"
          className={btn(log?.status === 'done')}
          onClick={() =>
            onLog(
              log?.status === 'done'
                ? null
                : { status: 'done', minutes: minutesBetween(s.start, s.end), ...(workout ? { whoop: whoopEffort(workout) } : {}) },
            )
          }
        >
          Done
        </button>
        <button
          type="button"
          className={btn(log?.status === 'missed')}
          onClick={() => onLog(log?.status === 'missed' ? null : { status: 'missed' })}
        >
          Missed
        </button>
        <button
          type="button"
          className={btn(log?.status === 'cancelled')}
          onClick={() => onLog(log?.status === 'cancelled' ? null : { status: 'cancelled' })}
        >
          Cancelled
        </button>
      </div>
      {!log && workout && (
        <p className="text-xs text-ink-2">WHOOP recorded a workout here (strain {workout.strain}). Tap Done to use it.</p>
      )}
      {log?.status === 'done' && log.whoop && !log.rpe && !rating && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
          <div className="min-w-0">
            <div className="text-[13px] font-medium">
              Effort {strainToEffort(log.whoop.strain)}/10 <span className="font-normal text-ink-2">· load {load(log)}</span>
            </div>
            <div className="num truncate text-xs text-ink-2">
              WHOOP strain {log.whoop.strain} · {log.whoop.minutes} min{log.whoop.avgHr ? ` · ${log.whoop.avgHr} bpm` : ''}
            </div>
          </div>
          <button type="button" onClick={() => setRating(true)} className="shrink-0 text-xs text-ink-2 underline">
            Change
          </button>
        </div>
      )}
      {log?.status === 'done' && (!log.whoop || log.rpe || rating) && (
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs text-ink-2">
            <span>How hard was it? (1 easy, 10 maximal)</span>
            {log.whoop && (
              <button
                type="button"
                onClick={() => {
                  setRating(false);
                  onLog({ ...log, rpe: undefined });
                }}
                className="shrink-0 underline"
              >
                Use WHOOP ({strainToEffort(log.whoop.strain)})
              </button>
            )}
          </div>
          <div className="grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${s.name} effort ${n}`}
                onClick={() => onLog({ ...log, rpe: n })}
                className={`h-7 rounded-md border text-xs ${log.rpe === n ? 'border-train bg-train/25 font-semibold' : 'border-line bg-surface-2'}`}
              >
                {n}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-2">
            Minutes
            <input
              aria-label={`${s.name} minutes`}
              inputMode="numeric"
              className="w-16 rounded-md bg-surface-2 px-2 py-1 text-sm text-ink"
              value={log.minutes ?? ''}
              onChange={(e) => onLog({ ...log, minutes: Number(e.target.value) || undefined })}
            />
            {effort(log) && load(log) ? <span>Load {load(log)}</span> : null}
          </label>
        </div>
      )}
    </li>
  );
}

/** WHOOP workouts from the encrypted cache, refreshed if stale. */
function useWorkouts(): WhoopWorkout[] {
  const vault = useVault();
  const [w, setW] = useState<WhoopWorkout[]>([]);
  useEffect(() => {
    getCache(vault).then((c) => setW(c?.workouts ?? []));
    sync(vault)
      .then((c) => c?.workouts && setW(c.workouts))
      .catch(() => {});
  }, [vault]);
  return w;
}

export function ClubToday({ recovery }: { recovery?: number }) {
  const { club, logs, saveLog } = useClub();
  const workouts = useWorkouts();
  const filled = useRef(new Set<string>());

  // Sessions ticked Done before WHOOP had scored the workout pick it up once it arrives.
  useEffect(() => {
    if (!club || !workouts.length) return;
    const today = todayId();
    for (const d of [today, addDays(today, -1)])
      for (const s of sessionsOn(club, d)) {
        const k = logKey(d, s.id);
        const l = logs[k];
        if (l?.status !== 'done' || l.whoop || filled.current.has(k)) continue;
        const w = matchWorkout(s, d, workouts);
        if (w) {
          filled.current.add(k);
          saveLog(k, { ...l, whoop: whoopEffort(w) });
        }
      }
  }, [club, logs, workouts, saveLog]);
  // Rows from yesterday stay visible once touched, so effort can be added after ticking Done.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  if (!club) return null;
  const today = todayId();
  const yesterday = addDays(today, -1);
  const todays = sessionsOn(club, today);
  const unlogged = sessionsOn(club, yesterday).filter((s) => !logs[logKey(yesterday, s.id)] || touched.has(s.id));
  const firstLog = Object.keys(logs).sort()[0]?.slice(0, 10);
  const ratio = acwr(logs, today, firstLog);
  const week = loadOver(logs, today, 7);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const planned = weekDates.reduce((n, d) => n + sessionsOn(club, d).length, 0);
  const done = weekDates.reduce((n, d) => n + sessionsOn(club, d).filter((s) => logs[logKey(d, s.id)]?.status === 'done').length, 0);

  return (
    <>
      <Card title={todays.length ? 'Club today' : 'No club session today'} tint="var(--train)">
        {todays.length > 0 ? (
          <ul className="divide-y divide-line text-sm">
            {todays.map((s) => (
              <SessionRow
                key={s.id}
                s={s}
                date={today}
                log={logs[logKey(today, s.id)]}
                recovery={recovery}
                workout={matchWorkout(s, today, workouts)}
                onLog={(l) => saveLog(logKey(today, s.id), l)}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">A rest day from the pool. Sleep, eat well and keep moving gently.</p>
        )}
        {unlogged.length > 0 && (
          <>
            <div className="mt-3 border-t border-line pt-2 text-xs font-semibold text-ink-2">Yesterday, not logged yet</div>
            <ul className="divide-y divide-line text-sm">
              {unlogged.map((s) => (
                <SessionRow
                  key={s.id}
                  s={s}
                  date={yesterday}
                  log={logs[logKey(yesterday, s.id)]}
                  workout={matchWorkout(s, yesterday, workouts)}
                  onLog={(l) => {
                    setTouched(new Set(touched).add(s.id));
                    saveLog(logKey(yesterday, s.id), l);
                  }}
                />
              ))}
            </ul>
          </>
        )}
      </Card>
      <Card title="Last 7 days" tint="var(--train)">
        <div className="flex items-baseline gap-4 text-sm">
          <div>
            <span className="text-2xl font-bold">
              {done}/{planned}
            </span>{' '}
            <span className="text-ink-2">sessions</span>
          </div>
          <div>
            <span className="text-2xl font-bold">{week.toLocaleString('en-GB')}</span> <span className="text-ink-2">load</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-ink-2">
          {loadAdvice(ratio) ??
            'Effort comes from WHOOP strain when your workout is recorded, or rate it yourself. After three weeks, Lyfe warns you when load jumps faster than usual.'}
        </p>
      </Card>
    </>
  );
}

const field = 'rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-sm outline-none focus:border-train';

function ClubEditor({ initial, onSave, onCancel }: { initial: ClubSession[]; onSave: (c: ClubSession[]) => void; onCancel: () => void }) {
  const [rows, setRows] = useState(initial);
  const set = (i: number, p: Partial<ClubSession>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={r.id} className="space-y-1.5 rounded-xl border border-line p-2">
          <div className="flex gap-1.5">
            <input
              aria-label="Session name"
              className={`${field} min-w-0 flex-1`}
              value={r.name}
              onChange={(e) => set(i, { name: e.target.value })}
            />
            <button
              type="button"
              aria-label={`Remove ${r.name}`}
              onClick={() => setRows(rows.filter((_, j) => j !== i))}
              className="px-1 text-ink-2"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <select aria-label="Day" className={field} value={r.weekday} onChange={(e) => set(i, { weekday: Number(e.target.value) })}>
              {WEEKDAYS.map((d, n) => (
                <option key={d} value={n}>
                  {d}
                </option>
              ))}
            </select>
            <input aria-label="Start" type="time" className={field} value={r.start} onChange={(e) => set(i, { start: e.target.value })} />
            <input aria-label="End" type="time" className={field} value={r.end} onChange={(e) => set(i, { end: e.target.value })} />
            <select
              aria-label="Type"
              className={field}
              value={r.kind}
              onChange={(e) => set(i, { kind: e.target.value as ClubSession['kind'] })}
            >
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRows([...rows, { id: crypto.randomUUID(), name: 'New session', kind: 'pool', weekday: 0, start: '18:00', end: '19:00' }])
        }
        className="text-sm text-train"
      >
        + Add session
      </button>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-line py-2.5 text-sm">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onSave([...rows].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)))}
          className="flex-[2] rounded-xl bg-train py-2.5 font-semibold text-white"
        >
          Save week
        </button>
      </div>
    </div>
  );
}

export function ClubWeek() {
  const { club, saveClub } = useClub();
  const [editing, setEditing] = useState(false);
  if (!club) return null;
  return (
    <Card
      title="Club week"
      tint="var(--train)"
      action={
        !editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-xs text-train">
            Edit
          </button>
        )
      }
    >
      {editing ? (
        <ClubEditor
          initial={club}
          onCancel={() => setEditing(false)}
          onSave={async (c) => {
            await saveClub(c);
            setEditing(false);
          }}
        />
      ) : (
        <ul className="space-y-1 text-sm">
          {club.map((s) => (
            <li key={s.id} className="flex gap-2">
              <span className="w-9 text-ink-2">{WEEKDAYS[s.weekday]}</span>
              <span className="flex-1">{s.name}</span>
              <span className="text-xs text-ink-2">{timeRange(s)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
