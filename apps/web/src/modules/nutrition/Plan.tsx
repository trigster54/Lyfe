import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card } from '../../ui/Card';
import { Sheet } from '../../ui/Sheet';
import { addDays, listPantry, statusLabel, type PantryItem } from './pantry';
import { deleteRecipe, getPlans, ideas, listRecipes, savePlan, saveRecipe, type DayPlan, type Recipe } from './recipes';
import { analyse, perServing } from './meal';
import { MEALS, addEntry, getDay, newId, searchFoods, type Meal } from './store';

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-food';
const SLOTS = MEALS;

function usePlanData() {
  const vault = useVault();
  const today = todayId();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [plans, setPlans] = useState<Record<string, DayPlan>>({});
  const [logged, setLogged] = useState<Set<string>>(new Set());
  const reload = useCallback(async () => {
    const [r, p, pl, day] = await Promise.all([listRecipes(vault), listPantry(vault), getPlans(vault, today), getDay(vault, today)]);
    setRecipes(r);
    setPantry(p);
    setPlans(pl);
    setLogged(new Set(day.entries.map((e) => e.name)));
  }, [vault, today]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { vault, today, recipes, pantry, plans, logged, reload };
}

const dayName = (date: string, today: string) =>
  date === today
    ? 'Today'
    : date === addDays(today, 1)
      ? 'Tomorrow'
      : new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric' });

function Macros({ r }: { r: Recipe }) {
  const m = r.perServing;
  return (
    <span className="text-xs text-ink-2">
      {m.kcal} kcal · P {m.protein} · C {m.carbs} · F {m.fat}
    </span>
  );
}

function Picker({
  title,
  recipes,
  pantry,
  today,
  onPick,
  onClose,
}: {
  title: string;
  recipes: Recipe[];
  pantry: PantryItem[];
  today: string;
  onPick: (r: Recipe, isNew?: boolean) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [own, setOwn] = useState({ name: '', ingredients: '' });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const ranked = ideas(recipes, pantry, today).filter(
    ({ recipe }) => !q.trim() || recipe.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  async function planOwn() {
    const name = own.name.trim();
    if (!name) return;
    setBusy(true);
    const items = own.ingredients.trim() ? await analyse(own.ingredients, searchFoods) : [];
    const known = items.filter((i) => i.source !== 'unknown');
    setBusy(false);
    if (items.length && !known.length) {
      setNote('Couldn\'t work out any of those ingredients. Try weights like "150g chicken".');
      return;
    }
    onPick(
      {
        id: newId(),
        name,
        serves: 1,
        ingredients: known.map((i) => ({ name: i.name.toLowerCase(), qty: `${i.grams} g` })),
        perServing: perServing(known, 1),
      },
      true,
    );
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <section className="panel mb-4 space-y-2 p-4 text-sm">
        <h2 className="text-[15px] font-semibold">Type your own</h2>
        <input
          className={input}
          aria-label="Meal name"
          placeholder="e.g. Chicken stir fry"
          value={own.name}
          onChange={(e) => setOwn({ ...own, name: e.target.value })}
        />
        <textarea
          className={`${input} font-mono text-sm leading-relaxed`}
          aria-label="Ingredients (optional)"
          rows={4}
          placeholder={'Ingredients with amounts (optional)\n150g chicken breast\n75g noodles\n100g stir fry veg'}
          value={own.ingredients}
          onChange={(e) => setOwn({ ...own, ingredients: e.target.value })}
        />
        {note && <p className="text-xs text-ink-2">{note}</p>}
        <button
          type="button"
          disabled={!own.name.trim() || busy}
          onClick={planOwn}
          className="press w-full rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
        >
          {busy ? 'Working it out…' : 'Plan this meal'}
        </button>
        <p className="text-xs text-ink-2">It's saved to your recipes too, with macros worked out from the ingredients.</p>
      </section>
      <input
        className={`${input} mb-2`}
        aria-label="Search recipes"
        placeholder="Search your recipes"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ul className="divide-y divide-line">
        {ranked.map(({ recipe, usesUp, missing }) => (
          <li key={recipe.id}>
            <button onClick={() => onPick(recipe)} className="w-full py-2.5 text-left">
              <div className="text-sm font-medium">{recipe.name}</div>
              <Macros r={recipe} />
              {usesUp.length > 0 && <div className="text-xs text-food">Uses up {usesUp.map((u) => u.name).join(', ')}</div>}
              {missing.length > 0 && <div className="text-xs text-ink-2">Need {missing.join(', ')}</div>}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function RecipeForm({ initial, onSave, onCancel }: { initial?: Recipe; onSave: (r: Recipe) => void; onCancel: () => void }) {
  const [f, setF] = useState({
    name: initial?.name ?? '',
    serves: String(initial?.serves ?? 1),
    ingredients: initial?.ingredients.map((x) => (x.qty ? `${x.qty} ${x.name}` : x.name)).join('\n') ?? '',
    kcal: String(initial?.perServing.kcal ?? ''),
    protein: String(initial?.perServing.protein ?? ''),
    carbs: String(initial?.perServing.carbs ?? ''),
    fat: String(initial?.perServing.fat ?? ''),
    method: initial?.method ?? '',
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const n = (s: string) => Number(s) || 0;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  async function workOut() {
    setBusy(true);
    const items = await analyse(f.ingredients, searchFoods);
    setBusy(false);
    const known = items.filter((i) => i.source !== 'unknown');
    if (!known.length) return setNote('Add ingredients with amounts first, e.g. "150g chicken breast".');
    const p = perServing(known, n(f.serves));
    setF((x) => ({ ...x, kcal: String(p.kcal), protein: String(p.protein), carbs: String(p.carbs), fat: String(p.fat) }));
    const missed = items.filter((i) => i.source === 'unknown').map((i) => i.line.name);
    setNote(
      missed.length ? `Couldn't find: ${missed.join(', ')}. Add those yourself.` : 'Worked out per serving. Check and adjust if needed.',
    );
  }
  return (
    <Card title={initial ? 'Edit recipe' : 'New recipe'} tint="var(--food)">
      <div className="space-y-2 text-sm">
        <input className={input} aria-label="Recipe name" placeholder="Recipe name" value={f.name} onChange={set('name')} />
        <label className="flex items-center gap-2">
          Serves
          <input className={`${input} w-20`} inputMode="numeric" value={f.serves} onChange={set('serves')} />
        </label>
        <textarea
          className={input}
          rows={4}
          placeholder={'Ingredients, one per line, e.g.\n150 g chicken breast\n75 g rice'}
          value={f.ingredients}
          onChange={set('ingredients')}
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-ink-2">Per serving</span>
          <button
            type="button"
            disabled={!f.ingredients.trim() || busy}
            onClick={workOut}
            className="rounded-full border border-line px-3 py-1 text-xs font-medium disabled:opacity-50"
          >
            {busy ? 'Working it out…' : 'Work out from ingredients'}
          </button>
        </div>
        {note && <p className="text-xs text-ink-2">{note}</p>}
        <div className="grid grid-cols-4 gap-1.5">
          <input className={input} inputMode="decimal" placeholder="kcal" value={f.kcal} onChange={set('kcal')} />
          <input className={input} inputMode="decimal" placeholder="P g" value={f.protein} onChange={set('protein')} />
          <input className={input} inputMode="decimal" placeholder="C g" value={f.carbs} onChange={set('carbs')} />
          <input className={input} inputMode="decimal" placeholder="F g" value={f.fat} onChange={set('fat')} />
        </div>
        <textarea className={input} rows={3} placeholder="Method (optional)" value={f.method} onChange={set('method')} />
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 rounded-xl border border-line py-2.5">
            Cancel
          </button>
          <button
            disabled={!f.name.trim() || !n(f.kcal)}
            onClick={() =>
              onSave({
                id: initial?.id ?? newId(),
                starter: initial?.starter,
                name: f.name.trim(),
                serves: Math.max(1, n(f.serves)),
                ingredients: f.ingredients
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .map((l) => {
                    const m = l.match(/^([\d.½¼¾]+\s*(?:g|kg|ml|l|tbsp|tsp|tin|tins|slices?|cups?)?)\s+(.+)$/i);
                    return m ? { qty: m[1]!.trim(), name: m[2]!.trim().toLowerCase() } : { name: l.toLowerCase() };
                  }),
                perServing: { kcal: n(f.kcal), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat) },
                method: f.method.trim() || undefined,
              })
            }
            className="press flex-[2] rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
          >
            Save recipe
          </button>
        </div>
      </div>
    </Card>
  );
}

function RecipeList({ recipes, onEdit, onDelete }: { recipes: Recipe[]; onEdit: (r: Recipe) => void; onDelete: (r: Recipe) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-line">
      {recipes.map((r) => (
        <li key={r.id} className="py-2">
          <button onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-center gap-2 text-left">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{r.name}</div>
              <Macros r={r} />
            </div>
            {open === r.id ? <ChevronUp className="size-4 text-ink-2" /> : <ChevronDown className="size-4 text-ink-2" />}
          </button>
          {open === r.id && (
            <div className="mt-2 space-y-2 text-sm">
              <div className="text-xs text-ink-2">Serves {r.serves}</div>
              <ul className="list-inside list-disc">
                {r.ingredients.map((x) => (
                  <li key={x.name}>{x.qty ? `${x.qty} ${x.name}` : x.name}</li>
                ))}
              </ul>
              {r.method && <p>{r.method}</p>}
              <div className="flex gap-3 text-xs">
                <button onClick={() => onEdit(r)} className="underline">
                  Edit
                </button>
                <button onClick={() => onDelete(r)} className="text-danger underline">
                  Delete
                </button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PlanTab() {
  const { vault, today, recipes, pantry, plans, logged, reload } = usePlanData();
  const [picking, setPicking] = useState<{ date: string; meal: Meal } | null>(null);
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null);
  if (!recipes) return <p className="text-sm text-ink-2">Loading…</p>;
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const top = ideas(recipes, pantry, today)
    .filter((x) => x.usesUp.length > 0)
    .slice(0, 3);

  const setSlot = async (date: string, meal: Meal, id?: string) => {
    const next = { ...plans[date] };
    if (id) next[meal] = id;
    else delete next[meal];
    await savePlan(vault, date, next);
    await reload();
  };

  const logIt = async (meal: Meal, r: Recipe) => {
    await addEntry(vault, today, { id: newId(), name: r.name, meal, at: Date.now(), ...r.perServing });
    await reload();
  };

  if (editing)
    return (
      <RecipeForm
        initial={editing === 'new' ? undefined : editing}
        onCancel={() => setEditing(null)}
        onSave={async (r) => {
          await saveRecipe(vault, r);
          setEditing(null);
          await reload();
        }}
      />
    );

  return (
    <div className="space-y-4">
      {top.length > 0 && (
        <Card title="Ideas to use things up" tint="var(--food)">
          <ul className="space-y-2">
            {top.map(({ recipe, usesUp }) => (
              <li key={recipe.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{recipe.name}</div>
                  <div className="text-xs text-food">
                    Uses {usesUp.map((u) => `${u.name} (${statusLabel(u, today).toLowerCase()})`).join(', ')}
                  </div>
                </div>
                <button
                  onClick={() => setSlot(today, 'dinner', recipe.id)}
                  className="shrink-0 rounded-full border border-line px-3 py-1 text-xs"
                  aria-label={`Plan ${recipe.name} for tonight`}
                >
                  Tonight
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {Object.keys(plans).map((date) => (
        <Card key={date} title={dayName(date, today)}>
          <ul className="space-y-1.5">
            {SLOTS.map((m) => {
              const r = plans[date]?.[m.id] ? byId.get(plans[date]![m.id]!) : undefined;
              return (
                <li key={m.id} className="flex items-center gap-2 text-sm">
                  <span className="w-20 shrink-0 text-xs text-ink-2">{m.label}</span>
                  {r ? (
                    <>
                      <span className="min-w-0 flex-1 truncate">{r.name}</span>
                      {date === today &&
                        (logged.has(r.name) ? (
                          <span className="flex items-center gap-1 text-xs text-health">
                            <Check className="size-3.5" /> Logged
                          </span>
                        ) : (
                          <button
                            onClick={() => logIt(m.id, r)}
                            className="rounded-full bg-food/20 px-2.5 py-0.5 text-xs font-medium"
                            aria-label={`Log ${r.name}`}
                          >
                            Log it
                          </button>
                        ))}
                      <button onClick={() => setSlot(date, m.id)} aria-label={`Remove ${r.name}`} className="p-1 text-ink-2">
                        <X className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setPicking({ date, meal: m.id })}
                      aria-label={`Plan ${m.label} ${dayName(date, today)}`}
                      className="flex flex-1 items-center gap-1 text-xs text-ink-2"
                    >
                      <Plus className="size-3.5" /> Add
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}

      <Card
        title="Recipes"
        action={
          <button onClick={() => setEditing('new')} className="flex items-center gap-1 text-xs text-food">
            <Plus className="size-3.5" /> New
          </button>
        }
      >
        <RecipeList
          recipes={recipes}
          onEdit={setEditing}
          onDelete={async (r) => {
            await deleteRecipe(vault, r);
            await reload();
          }}
        />
        <p className="mt-2 text-xs text-ink-2">Starter recipe macros are approximate, per serving.</p>
      </Card>

      {picking && (
        <Picker
          title={`${MEALS.find((m) => m.id === picking.meal)!.label}, ${dayName(picking.date, today).toLowerCase()}`}
          recipes={recipes}
          pantry={pantry}
          today={today}
          onClose={() => setPicking(null)}
          onPick={async (r, isNew) => {
            if (isNew) await saveRecipe(vault, r);
            await setSlot(picking.date, picking.meal, r.id);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}
