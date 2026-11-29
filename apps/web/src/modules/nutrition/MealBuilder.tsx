import { useState, type FormEvent } from 'react';
import { AlertCircle, ChevronDown, Search, Trash2 } from 'lucide-react';
import { matchGeneric, mealName, nameParts, resolveFood, scale, sum, type Resolved } from './meal';
import { rankFoods, resolveMeal, searchQuery } from './paragraph';
import { newId, searchFoods, type Entry, type Food, type Meal } from './store';

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-food';
const macros = (t: Resolved['totals']) =>
  `${t.kcal} kcal · P ${Math.round(t.protein)} · C ${Math.round(t.carbs)} · F ${Math.round(t.fat)}`;
const needsLook = (i: Resolved) => i.source === 'open-food-facts' || i.source === 'unknown' || !!i.note;

/** Type what you ate the way you'd say it; Lyfe splits it into ingredients for you to check, then logs one meal. */
export function MealBuilder({ meal, onAdd }: { meal: Meal; onAdd: (e: Entry) => void }) {
  const [text, setText] = useState('');
  const [items, setItems] = useState<Resolved[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function work() {
    if (!text.trim()) return;
    setBusy(true);
    const out = await resolveMeal(text, searchFoods);
    setItems(out);
    setOpen(null);
    setName(mealName(nameParts(out)));
    setBusy(false);
  }

  if (!items)
    return (
      <div className="space-y-2">
        <p className="text-sm text-ink-2">Type it how you'd say it. Weights and brand names make it more accurate.</p>
        <textarea
          aria-label="What you ate"
          className={`${input} min-h-[150px] text-[15px] leading-relaxed`}
          placeholder="200g Tesco chicken breast, a Warburtons bagel with 30g Philadelphia light and 2 eggs"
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
        <p className="text-xs text-ink-2">You'll see each item to check before anything is logged.</p>
      </div>
    );

  const t = sum(items.map((i) => i.totals));
  const update = (k: number, next: Resolved) => setItems(items.map((i, n) => (n === k ? next : i)));
  const setGrams = (k: number, grams: number) => update(k, { ...items[k]!, grams, totals: scale(items[k]!.per100, grams) });
  const checks = items.filter(needsLook).length;

  return (
    <div className="space-y-3">
      <label className="block text-sm">
        Meal name
        <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="text-xs text-ink-2">
        {items.length} item{items.length === 1 ? '' : 's'} found.{' '}
        {checks ? `${checks} marked to check. Tap any item to swap the match or type in the label.` : 'Tap any item to change it.'}
      </p>
      <ul className="divide-y divide-white/[0.06] rounded-xl bg-surface-2 px-3">
        {items.map((i, k) => (
          <li key={k} className="py-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(open === k ? null : k)}
                aria-expanded={open === k}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-1 text-sm">
                  {needsLook(i) && <AlertCircle className="size-3.5 shrink-0 text-food" aria-label="Check this one" />}
                  <span className="truncate">{i.name}</span>
                  <ChevronDown className={`size-3.5 shrink-0 text-ink-2 transition-transform ${open === k ? 'rotate-180' : ''}`} />
                </div>
                <div className="num truncate text-xs text-ink-2">
                  {i.source === 'unknown' ? `Couldn't find "${i.line.raw.trim()}". Tap to search or type it in.` : macros(i.totals)}
                </div>
                {i.note && open !== k && <div className="truncate text-xs text-food/80">{i.note}</div>}
              </button>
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
              <button
                type="button"
                aria-label={`Remove ${i.name}`}
                onClick={() => {
                  setItems(items.filter((_, n) => n !== k));
                  setOpen(null);
                }}
                className="-mr-1 p-1.5 text-ink-2/60"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            {open === k && <ItemEditor item={i} onChange={(n) => update(k, n)} />}
          </li>
        ))}
      </ul>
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
          Edit text
        </button>
        <button
          type="button"
          disabled={!t.kcal}
          onClick={() => {
            const kept = items.filter((i) => i.source !== 'unknown' && i.grams > 0);
            onAdd({
              id: newId(),
              name: name.trim() || mealName(nameParts(kept)),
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
      <p className="text-center text-[11px] text-ink-2">Brand values from Open Food Facts. Others are typical UK values.</p>
    </div>
  );
}

/** Swap an item's match, search again, or type the label's per-100 g values. */
function ItemEditor({ item, onChange }: { item: Resolved; onChange: (r: Resolved) => void }) {
  const [q, setQ] = useState(searchQuery(item.line));
  const [found, setFound] = useState<Food[] | null>(item.alts?.length ? item.alts : null);
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState(item.source === 'unknown');
  const [label, setLabel] = useState({ kcal: '', protein: '', carbs: '', fat: '' });
  const generic = matchGeneric(item.line.name);
  const pick = (f: Food) => {
    const r = resolveFood(item.line, f, found ?? undefined);
    onChange({ ...r, grams: item.grams || r.grams, totals: scale(f.per100, item.grams || r.grams) });
  };

  async function search(e: FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setStatus('Searching…');
    try {
      const all = await searchFoods(q.trim());
      const ranked = rankFoods(q, all);
      const list = (ranked.length ? ranked : all).slice(0, 8);
      setFound(list);
      setStatus(list.length ? '' : 'No matches. Try fewer words, or type the label in below.');
    } catch {
      setStatus("Couldn't search right now. Type the label in below instead.");
    }
  }

  const n = (s: string) => Number(s) || 0;
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-surface p-2.5">
      {item.note && <p className="text-xs text-food/90">{item.note}</p>}
      <form onSubmit={search} className="flex gap-2">
        <input
          aria-label="Search for this item"
          className={`${input} py-1.5 text-sm`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search products"
        />
        <button className="press rounded-full bg-ink px-3 text-bg" aria-label="Search">
          <Search className="size-4" />
        </button>
      </form>
      {status && <p className="text-xs text-ink-2">{status}</p>}
      {(found?.length || generic) && (
        <ul className="max-h-48 divide-y divide-white/[0.06] overflow-y-auto">
          {generic && item.source !== 'built-in' && (
            <li>
              <button
                type="button"
                onClick={() =>
                  onChange({ ...item, name: generic.name, per100: generic.per100, totals: scale(generic.per100, item.grams || 100), grams: item.grams || 100, source: 'built-in', note: undefined })
                }
                className="w-full py-1.5 text-left text-sm"
              >
                {generic.name} <span className="text-xs text-ink-2">· typical · {generic.per100.kcal} kcal/100 g</span>
              </button>
            </li>
          )}
          {found?.map((f) => (
            <li key={f.code}>
              <button type="button" onClick={() => pick(f)} className="w-full py-1.5 text-left text-sm">
                <span className="line-clamp-1">{f.name}</span>
                <span className="block truncate text-xs text-ink-2">{[f.brand, `${f.per100.kcal} kcal/100 g`].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {manual ? (
        <div className="space-y-1.5">
          <p className="text-xs text-ink-2">From the label, per 100 g</p>
          <div className="grid grid-cols-4 gap-1.5">
            {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
              <input
                key={k}
                aria-label={`${k} per 100 g`}
                inputMode="decimal"
                placeholder={k === 'kcal' ? 'kcal' : `${k[0]!.toUpperCase()}${k.slice(1)} g`}
                className={`${input} px-2 py-1.5 text-sm`}
                value={label[k]}
                onChange={(e) => setLabel({ ...label, [k]: e.target.value })}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={!n(label.kcal)}
            onClick={() => {
              const per100 = { kcal: n(label.kcal), protein: n(label.protein), carbs: n(label.carbs), fat: n(label.fat) };
              const grams = item.grams || 100;
              onChange({ ...item, name: item.source === 'unknown' ? item.line.name : item.name, per100, grams, totals: scale(per100, grams), source: 'manual', note: undefined });
            }}
            className="w-full rounded-full border border-line py-1.5 text-sm disabled:opacity-50"
          >
            Use these values
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setManual(true)} className="text-xs text-ink-2 underline">
          Type in the label instead
        </button>
      )}
    </div>
  );
}
