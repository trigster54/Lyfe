import { useCallback, useEffect, useState } from 'react';
import { Moon, Plus } from 'lucide-react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card } from '../../ui/Card';
import { Pcl5Card } from './Pcl5';
import { COMMON_TRIGGERS, COPING, PTSD_LOG, SYMPTOMS, insights, topTriggers, type DayEntry, type PtsdDay } from './ptsd';
import { getCache, type WhoopDay } from './whoop';

const EMPTY: PtsdDay = { intensity: 0, symptoms: [], triggers: [], coping: [] };

export function usePtsdLog() {
  const vault = useVault();
  const [entries, setEntries] = useState<DayEntry[] | null>(null);
  const [whoop, setWhoop] = useState<WhoopDay[]>([]);
  const reload = useCallback(async () => {
    const [rows, cache] = await Promise.all([vault.list<PtsdDay>(PTSD_LOG), getCache(vault)]);
    setEntries(rows.map((r) => ({ date: r.id, log: r.value })).sort((a, b) => b.date.localeCompare(a.date)));
    setWhoop(cache?.days ?? []);
  }, [vault]);
  useEffect(() => {
    reload();
  }, [reload]);
  const save = async (date: string, log: PtsdDay) => {
    await vault.put(PTSD_LOG, date, log);
    await reload();
  };
  return { entries, whoop, save };
}

function Chips({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-health bg-health/15 font-semibold' : 'border-line text-ink-2'}`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

const label = 'mb-1.5 text-sm font-medium';

function TodayLog({
  initial,
  knownTriggers,
  onSave,
}: {
  initial?: PtsdDay;
  knownTriggers: string[];
  onSave: (d: PtsdDay) => Promise<void>;
}) {
  const [d, setD] = useState<PtsdDay>(initial ?? EMPTY);
  const [custom, setCustom] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (initial) setD(initial);
  }, [initial]);
  const set = (p: Partial<PtsdDay>) => {
    setD({ ...d, ...p });
    setSaved(false);
  };
  const triggerOptions = [...new Set([...COMMON_TRIGGERS, ...knownTriggers, ...d.triggers])];

  return (
    <Card title="How today's going" tint="var(--health)">
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="font-medium">How hard has today been?</span>
            <span className="text-ink-2">{d.intensity} / 10</span>
          </div>
          <div className="grid grid-cols-11 gap-1">
            {Array.from({ length: 11 }, (_, n) => (
              <button
                key={n}
                type="button"
                aria-label={`Intensity ${n}`}
                onClick={() => set({ intensity: n })}
                className={`h-8 rounded-md border text-xs ${d.intensity === n ? 'border-health bg-health/20 font-semibold' : 'border-line bg-surface-2'}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink-2">
            <span>Fine</span>
            <span>Hardest</span>
          </div>
        </div>

        <div>
          <div className={label}>What showed up?</div>
          <Chips options={SYMPTOMS} value={d.symptoms} onChange={(symptoms) => set({ symptoms })} />
        </div>

        <div>
          <div className={label}>Triggers</div>
          <Chips options={triggerOptions} value={d.triggers} onChange={(triggers) => set({ triggers })} />
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = custom.trim();
              if (t && !d.triggers.includes(t)) set({ triggers: [...d.triggers, t] });
              setCustom('');
            }}
          >
            <input
              className="flex-1 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-health"
              placeholder="Add your own trigger"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button aria-label="Add trigger" className="rounded-xl border border-line px-2.5">
              <Plus className="size-4" />
            </button>
          </form>
        </div>

        <div>
          <label className="flex items-center justify-between text-sm font-medium">
            <span className="flex items-center gap-1.5">
              <Moon className="size-4" /> Nightmares last night
            </span>
            <input
              type="checkbox"
              className="size-5 accent-[var(--health)]"
              checked={!!d.nightmare}
              onChange={(e) => set({ nightmare: e.target.checked ? { intensity: 3 } : undefined })}
            />
          </label>
          {d.nightmare && (
            <div className="mt-2 space-y-2">
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Nightmare intensity ${n}`}
                    onClick={() => set({ nightmare: { ...d.nightmare!, intensity: n } })}
                    className={`h-8 rounded-lg border text-sm ${d.nightmare!.intensity === n ? 'border-health bg-health/15 font-semibold' : 'border-line bg-surface-2'}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-xs text-ink-2">
                <span>Mild</span>
                <span>Severe</span>
              </div>
            </div>
          )}
        </div>

        <div>
          <div className={label}>What helped?</div>
          <Chips options={COPING} value={d.coping} onChange={(coping) => set({ coping })} />
        </div>

        <textarea
          className="w-full rounded-xl border border-line bg-surface-2 p-3 text-sm outline-none focus:border-health"
          rows={2}
          placeholder="Anything else? (private, encrypted)"
          value={d.note ?? ''}
          onChange={(e) => set({ note: e.target.value || undefined })}
        />
        <button
          type="button"
          onClick={async () => {
            await onSave(d);
            setSaved(true);
          }}
          className="press w-full rounded-full bg-ink py-2.5 font-semibold text-bg"
        >
          {saved ? 'Saved' : initial ? 'Update today' : 'Save today'}
        </button>
      </div>
    </Card>
  );
}

/** Last 14 days as bars, with a moon for nights with nightmares. */
function History({ entries }: { entries: DayEntry[] }) {
  const byDate = new Map(entries.map((e) => [e.date, e.log]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return todayId(d);
  });
  return (
    <Card title="Last 14 days" tint="var(--health)">
      <div className="flex h-28 items-end gap-1">
        {days.map((date) => {
          const log = byDate.get(date);
          return (
            <div
              key={date}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              title={log ? `${date}: ${log.intensity}/10` : date}
            >
              {log?.nightmare && <Moon className="size-3 text-ink-2" aria-label="nightmare" />}
              <div
                className={`w-full rounded-sm ${log ? 'bg-health' : 'bg-surface-2'}`}
                style={{ height: log ? `${Math.max(log.intensity * 10, 4)}%` : '4%', opacity: log ? 0.4 + log.intensity * 0.06 : 1 }}
              />
              <span className="text-[9px] text-ink-2">{Number(date.slice(8))}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Patterns({ entries, whoop }: { entries: DayEntry[]; whoop: WhoopDay[] }) {
  const recent = entries.slice(0, 30);
  const tops = topTriggers(recent);
  const notes = insights(recent, whoop);
  return (
    <Card title="Patterns" tint="var(--health)">
      {tops.length === 0 && notes.length === 0 ? (
        <p className="text-sm text-ink-2">
          Patterns will show here after about a week of logging, alongside your WHOOP sleep and recovery.
        </p>
      ) : (
        <div className="space-y-3 text-sm">
          {tops.length > 0 && (
            <div>
              <div className="mb-1 text-xs text-ink-2">Most common triggers (last 30 days)</div>
              <div className="flex flex-wrap gap-1.5">
                {tops.map((t) => (
                  <span key={t.name} className="rounded-full bg-surface-2 px-3 py-1 text-xs">
                    {t.name} × {t.count}
                  </span>
                ))}
              </div>
            </div>
          )}
          {notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </div>
      )}
    </Card>
  );
}

export function PtsdTab() {
  const { entries, whoop, save } = usePtsdLog();
  if (!entries) return <p className="text-sm text-ink-2">Loading…</p>;
  const today = todayId();
  const knownTriggers = [...new Set(entries.flatMap((e) => e.log.triggers))];
  return (
    <div className="space-y-4">
      <TodayLog initial={entries.find((e) => e.date === today)?.log} knownTriggers={knownTriggers} onSave={(d) => save(today, d)} />
      <History entries={entries} />
      <Patterns entries={entries} whoop={whoop} />
      <Pcl5Card />
    </div>
  );
}
