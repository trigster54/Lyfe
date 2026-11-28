import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ScanLine, Search, X } from 'lucide-react';
import { useVault } from '../../core/session';
import { MealBuilder } from './MealBuilder';
import { Scanner } from './Scanner';
import { MEALS, getRecent, lookupBarcode, newId, portion, searchFoods, type Entry, type Food, type Meal } from './store';

type Tab = 'search' | 'meal' | 'scan' | 'quick';

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-food';

export function AddFood({ meal: initialMeal, onAdd, onClose }: { meal: Meal; onAdd: (e: Entry, f?: Food) => void; onClose: () => void }) {
  const vault = useVault();
  const [tab, setTab] = useState<Tab>('search');
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Food[] | null>(null);
  const [recent, setRecent] = useState<Food[]>([]);
  const [picked, setPicked] = useState<Food | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    getRecent(vault).then(setRecent);
  }, [vault]);

  async function search(e: FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setStatus('Searching…');
    try {
      const foods = await searchFoods(q.trim());
      setResults(foods);
      setStatus(foods.length ? '' : 'No matches. Try fewer words, or type it in under Meal or Quick.');
    } catch {
      setStatus("Couldn't search right now. Check your connection, or use Quick add.");
    }
  }

  const onCode = useCallback(async (code: string) => {
    setStatus(`Looking up ${code}…`);
    try {
      const f = await lookupBarcode(code);
      if (f) {
        setPicked(f);
        setStatus('');
      } else {
        setStatus(`Barcode ${code} isn't in the food database yet. Use Quick add instead.`);
        setTab('quick');
      }
    } catch {
      setStatus("Couldn't look that up right now.");
    }
  }, []);

  const list = (foods: Food[]) => (
    <ul className="divide-y divide-line">
      {foods.map((f) => (
        <li key={f.code}>
          <button onClick={() => setPicked(f)} className="flex w-full items-center gap-3 py-2.5 text-left">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{f.name}</div>
              <div className="truncate text-xs text-ink-2">{[f.brand, `${f.per100.kcal} kcal / 100 g`].filter(Boolean).join(' · ')}</div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="to-screen-bottom fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center" onClick={onClose}>
      <div
        className="pb-safe max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-surface p-4 md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Add food"
      >
        <header className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Add food</h2>
          <button onClick={onClose} aria-label="Close" className="text-ink-2">
            <X className="size-5" />
          </button>
        </header>

        <div className="mb-3 flex gap-1.5 overflow-x-auto">
          {MEALS.map((m) => (
            <button
              key={m.id}
              onClick={() => setMeal(m.id)}
              className={`rounded-full border px-3 py-1 text-xs ${meal === m.id ? 'border-food bg-food/15 font-semibold' : 'border-line text-ink-2'}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {picked ? (
          <Portion food={picked} meal={meal} onBack={() => setPicked(null)} onAdd={onAdd} />
        ) : (
          <>
            <div className="mb-3 grid grid-cols-4 rounded-xl bg-surface-2 p-1 text-sm">
              {(['search', 'meal', 'scan', 'quick'] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTab(t);
                    setStatus('');
                  }}
                  className={`rounded-lg py-1.5 ${tab === t ? 'bg-surface font-semibold shadow-sm' : 'text-ink-2'}`}
                >
                  {t === 'search' ? 'Search' : t === 'meal' ? 'Meal' : t === 'scan' ? 'Scan' : 'Quick'}
                </button>
              ))}
            </div>

            {tab === 'search' && (
              <>
                <form onSubmit={search} className="mb-2 flex gap-2">
                  <input className={input} placeholder="e.g. Greek yogurt" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
                  <button className="press rounded-full bg-ink px-3 text-bg" aria-label="Search">
                    <Search className="size-4" />
                  </button>
                </form>
                {status && <p className="py-2 text-sm text-ink-2">{status}</p>}
                {results
                  ? list(results)
                  : recent.length > 0 && (
                      <>
                        <h3 className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink-2">Recent</h3>
                        {list(recent)}
                      </>
                    )}
              </>
            )}

            {tab === 'scan' && (
              <>
                <Scanner onCode={onCode} />
                {status && <p className="mt-2 text-center text-sm">{status}</p>}
                <p className="mt-2 flex items-center justify-center gap-1 text-xs text-ink-2">
                  <ScanLine className="size-3.5" /> Food data from Open Food Facts
                </p>
              </>
            )}

            {tab === 'meal' && <MealBuilder meal={meal} onAdd={onAdd} />}

            {tab === 'quick' && <QuickAdd meal={meal} onAdd={onAdd} note={status} />}
          </>
        )}
      </div>
    </div>
  );
}

function Portion({ food, meal, onBack, onAdd }: { food: Food; meal: Meal; onBack: () => void; onAdd: (e: Entry, f?: Food) => void }) {
  const [grams, setGrams] = useState(String(food.servingG ?? 100));
  const g = Number(grams) || 0;
  const p = portion(food, g);
  return (
    <div className="space-y-3">
      <div>
        <div className="font-semibold">{food.name}</div>
        <div className="text-xs text-ink-2">
          {[food.brand, food.servingLabel && `serving ${food.servingLabel}`].filter(Boolean).join(' · ')}
        </div>
      </div>
      <label className="block text-sm">
        Amount (g or ml)
        <input className={`${input} mt-1`} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
      </label>
      {food.servingG && (
        <div className="flex gap-1.5">
          {[0.5, 1, 2].map((n) => (
            <button
              key={n}
              onClick={() => setGrams(String(Math.round(food.servingG! * n)))}
              className="rounded-full border border-line px-3 py-1 text-xs"
            >
              {n} serving{n === 1 ? '' : 's'}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 gap-2 text-center text-sm">
        {(
          [
            ['kcal', p.kcal],
            ['Protein', p.protein],
            ['Carbs', p.carbs],
            ['Fat', p.fat],
          ] as const
        ).map(([l, v]) => (
          <div key={l} className="rounded-xl bg-surface-2 py-2">
            <div className="font-bold">{v}</div>
            <div className="text-xs text-ink-2">{l}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={onBack} className="flex-1 rounded-xl border border-line py-2.5">
          Back
        </button>
        <button
          disabled={g <= 0}
          onClick={() => onAdd({ id: newId(), name: food.name, brand: food.brand, grams: g, meal, at: Date.now(), ...p }, food)}
          className="press flex-[2] rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}

function QuickAdd({ meal, onAdd, note }: { meal: Meal; onAdd: (e: Entry) => void; note?: string }) {
  const [f, setF] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const n = (s: string) => Number(s) || 0;
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd({
          id: newId(),
          name: f.name.trim() || 'Quick add',
          meal,
          at: Date.now(),
          kcal: n(f.kcal),
          protein: n(f.protein),
          carbs: n(f.carbs),
          fat: n(f.fat),
        });
      }}
    >
      {note && <p className="text-sm text-ink-2">{note}</p>}
      <input className={input} placeholder="What was it?" value={f.name} onChange={set('name')} />
      <div className="grid grid-cols-2 gap-2">
        <input className={input} inputMode="decimal" placeholder="kcal" value={f.kcal} onChange={set('kcal')} />
        <input className={input} inputMode="decimal" placeholder="Protein g" value={f.protein} onChange={set('protein')} />
        <input className={input} inputMode="decimal" placeholder="Carbs g" value={f.carbs} onChange={set('carbs')} />
        <input className={input} inputMode="decimal" placeholder="Fat g" value={f.fat} onChange={set('fat')} />
      </div>
      <button disabled={!n(f.kcal)} className="press w-full rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50">
        Add
      </button>
    </form>
  );
}
