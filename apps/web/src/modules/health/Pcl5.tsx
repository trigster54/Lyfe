import { useCallback, useEffect, useState } from 'react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card } from '../../ui/Card';
import { PCL5, PCL5_CLUSTERS, PCL5_ITEMS, PCL5_SCALE, describePcl5, pcl5Due, scorePcl5, type Pcl5Result } from './ptsd';

function usePcl5() {
  const vault = useVault();
  const [results, setResults] = useState<Pcl5Result[] | null>(null);
  const reload = useCallback(async () => {
    const rows = await vault.list<Pcl5Result>(PCL5);
    setResults(rows.map((r) => r.value).sort((a, b) => b.date.localeCompare(a.date)));
  }, [vault]);
  useEffect(() => {
    reload();
  }, [reload]);
  const save = async (r: Pcl5Result) => {
    await vault.put(PCL5, r.date, r);
    await reload();
  };
  return { results, save };
}

function Questionnaire({ onDone, onCancel }: { onDone: (answers: number[]) => void; onCancel: () => void }) {
  const [answers, setAnswers] = useState<(number | undefined)[]>(Array(20).fill(undefined));
  const complete = answers.every((a) => a != null);
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Thinking about a stressful experience, how much were you bothered by each of these <b>in the past week</b>? Take breaks if you need
        to.
      </p>
      <ol className="space-y-4">
        {PCL5_ITEMS.map((q, i) => (
          <li key={i}>
            <p className="mb-1.5 text-sm">
              <span className="text-ink-2">{i + 1}. </span>
              {q}
            </p>
            <div className="grid grid-cols-5 gap-1">
              {PCL5_SCALE.map((s, v) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`Item ${i + 1}: ${s}`}
                  onClick={() => setAnswers(answers.map((a, j) => (j === i ? v : a)))}
                  className={`rounded-lg border px-1 py-1.5 text-[11px] leading-tight ${answers[i] === v ? 'border-health bg-health/20 font-semibold' : 'border-line bg-surface-2 text-ink-2'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-line py-2.5">
          Cancel
        </button>
        <button
          type="button"
          disabled={!complete}
          onClick={() => onDone(answers as number[])}
          className="press flex-[2] rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
        >
          {complete ? 'See my score' : `${answers.filter((a) => a == null).length} left`}
        </button>
      </div>
    </div>
  );
}

function Trend({ results }: { results: Pcl5Result[] }) {
  const pts = results.slice(0, 12).reverse();
  if (pts.length < 2) return null;
  const w = 300;
  const h = 80;
  const x = (i: number) => (i / (pts.length - 1)) * (w - 16) + 8;
  const y = (v: number) => h - 8 - (v / 80) * (h - 16);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 w-full" role="img" aria-label="Weekly score trend">
      <line x1={8} x2={w - 8} y1={y(33)} y2={y(33)} stroke="var(--line)" strokeDasharray="4 4" />
      <polyline fill="none" stroke="var(--health)" strokeWidth={2} points={pts.map((p, i) => `${x(i)},${y(p.total)}`).join(' ')} />
      {pts.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.total)} r={3} fill="var(--health)" />
      ))}
    </svg>
  );
}

export function Pcl5Card() {
  const { results, save } = usePcl5();
  const [open, setOpen] = useState(false);
  if (!results) return null;
  const today = todayId();
  const last = results[0];
  const due = pcl5Due(last?.date, today);

  if (open)
    return (
      <Card title="Weekly self-check" tint="var(--health)">
        <Questionnaire
          onCancel={() => setOpen(false)}
          onDone={async (answers) => {
            await save({ date: today, answers, total: scorePcl5(answers).total });
            setOpen(false);
          }}
        />
      </Card>
    );

  const clusters = last ? scorePcl5(last.answers).clusters : undefined;
  return (
    <Card title="Weekly self-check (PCL-5)" tint="var(--health)">
      {last ? (
        <div className="space-y-2 text-sm">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold">{last.total}</span>
            <span className="text-ink-2">
              / 80 on {new Date(last.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </span>
          </div>
          <p>{describePcl5(last.total, results[1]?.total)}</p>
          {clusters && (
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {PCL5_CLUSTERS.map((c) => (
                <div key={c.id} className="flex justify-between rounded-lg bg-surface-2 px-2.5 py-1.5">
                  <span className="text-ink-2">{c.label}</span>
                  <b>
                    {clusters[c.id]}/{c.items.length * 4}
                  </b>
                </div>
              ))}
            </div>
          )}
          <Trend results={results} />
        </div>
      ) : (
        <p className="text-sm text-ink-2">
          A 20-question check, once a week, that shows whether symptoms are easing over time. It takes about five minutes.
        </p>
      )}
      <p className="mt-3 text-xs text-ink-2">
        A self-check to track change, not a diagnosis. Your GP or therapist can help make sense of it.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`press mt-3 w-full rounded-full py-2.5 font-semibold ${due ? 'bg-ink text-bg' : 'border border-line'}`}
      >
        {due ? (last ? 'Do this week’s check' : 'Start first check') : 'Do it again anyway'}
      </button>
    </Card>
  );
}
