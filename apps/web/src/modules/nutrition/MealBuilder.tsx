import { useState } from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';
import { mealName, parseLine, resolveFood, resolveGeneric, scale, sum, unknown, type Resolved } from './meal';
import { newId, searchFoods, type Entry, type Meal } from './store';

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-food';

/** Type a meal as ingredients with amounts; Lyfe works out each one and logs the lot as one meal. */
export function MealBuilder({ meal, onAdd }: { meal: Meal; onAdd: (e: Entry) => void }) {
  const [text, setText] = useState('');
  const [items, setItems] = useState<Resolved[] | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function work() {
    const lines = text
      .split('\n')
      .map(parseLine)
      .filter((l) => l !== null);
    if (!lines.length) return;
    setBusy(true);
    const out = await Promise.all(
      lines.map(async (l) => {
        const g = resolveGeneric(l);
        if (g) return g;
        try {
          const [f] = await searchFoods(l.name);
          return f ? resolveFood(l, f) : unknown(l);
        } catch {
          return unknown(l);
        }
      }),
    );
    setItems(out);
    setName(mealName(out.filter((i) => i.source !== 'unknown')));
    setBusy(false);
  }

  if (!items)
    return (
      <div className="space-y-2">
        <p className="text-sm text-ink-2">One ingredient per line, with a weight or a count.</p>
        <textarea
          aria-label="Ingredients"
          className={`${input} min-h-[150px] font-mono text-sm leading-relaxed`}
          placeholder={'150g chicken breast\n75g rice\n100g broccoli\n1 tsp olive oil\n2 eggs'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
        <button
          type="button"
          disabled={!text.trim() || busy}
          onClick={work}
          className="press w-full rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
        >
          {busy ? 'Working it out…' : 'Work it out'}
        </button>
      </div>
    );

  const t = sum(items.map((i) => i.totals));
  const setGrams = (k: number, grams: number) =>
    setItems(items.map((i, n) => (n === k ? { ...i, grams, totals: scale(i.per100, grams) } : i)));
  const hasCheck = items.some((i) => i.source !== 'built-in');

  return (
    <div className="space-y-3">
      <label className="block">
        Meal name
        <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <ul className="divide-y divide-white/[0.06] rounded-xl bg-surface-2 px-3">
        {items.map((i, k) => (
          <li key={k} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 truncate text-sm">
                {i.source !== 'built-in' && <AlertCircle className="size-3.5 shrink-0 text-food" aria-label="Check this one" />}
                <span className="truncate">{i.name}</span>
              </div>
              <div className="num truncate text-xs text-ink-2">
                {i.source === 'unknown'
                  ? `Couldn't find "${i.line.name}". Remove it or log it with Quick add.`
                  : `${i.totals.kcal} kcal · P ${Math.round(i.totals.protein)} · C ${Math.round(i.totals.carbs)} · F ${Math.round(i.totals.fat)}`}
              </div>
            </div>
            {i.source !== 'unknown' && (
              <label className="flex shrink-0 items-center gap-1 text-xs">
                <input
                  aria-label={`Grams of ${i.name}`}
                  inputMode="decimal"
                  className="num w-14 rounded-lg border border-line bg-surface px-1.5 py-1 text-right text-sm text-ink"
                  value={i.grams || ''}
                  onChange={(e) => setGrams(k, Number(e.target.value) || 0)}
                />
                g
              </label>
            )}
            <button
              type="button"
              aria-label={`Remove ${i.name}`}
              onClick={() => setItems(items.filter((_, n) => n !== k))}
              className="-mr-1 p-1.5 text-ink-2/60"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {hasCheck && (
        <p className="flex gap-1.5 text-xs text-ink-2">
          <AlertCircle className="mt-px size-3.5 shrink-0 text-food" /> Marked items came from Open Food Facts or weren't found, so check
          them.
        </p>
      )}
      <div className="grid grid-cols-4 gap-2 text-center text-sm">
        {(
          [
            ['kcal', t.kcal],
            ['Protein', t.protein],
            ['Carbs', t.carbs],
            ['Fat', t.fat],
          ] as const
        ).map(([l, v]) => (
          <div key={l} className="rounded-xl bg-surface-2 py-2">
            <div className="num font-bold">{v}</div>
            <div className="text-xs text-ink-2">{l}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setItems(null)} className="flex-1 rounded-full border border-line py-2.5">
          Edit list
        </button>
        <button
          type="button"
          disabled={!t.kcal}
          onClick={() => {
            const kept = items.filter((i) => i.source !== 'unknown' && i.grams > 0);
            onAdd({
              id: newId(),
              name: name.trim() || mealName(kept),
              grams: kept.reduce((n, i) => n + i.grams, 0),
              meal,
              at: Date.now(),
              ...sum(kept.map((i) => i.totals)),
              items: kept.map((i) => ({ name: i.name, grams: i.grams, kcal: i.totals.kcal })),
            });
          }}
          className="press flex-[2] rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
        >
          Add meal
        </button>
      </div>
    </div>
  );
}
