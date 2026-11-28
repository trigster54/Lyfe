import { useCallback, useEffect, useState } from 'react';
import { ListPlus, Plus } from 'lucide-react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card } from '../../ui/Card';
import { listPantry, savePantryItem } from './pantry';
import { getPlans, getShopping, listRecipes, saveShopping, shoppingFromPlan, type ShoppingItem } from './recipes';
import { newId } from './store';

export function ShoppingTab() {
  const vault = useVault();
  const [items, setItems] = useState<ShoppingItem[] | null>(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    getShopping(vault).then(setItems);
  }, [vault]);

  const update = useCallback(
    async (next: ShoppingItem[]) => {
      setItems(next);
      await saveShopping(vault, next);
    },
    [vault],
  );

  if (!items) return <p className="text-sm text-ink-2">Loading…</p>;
  const todo = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);

  const fromPlan = async () => {
    const today = todayId();
    const [plans, recipes, pantry] = await Promise.all([getPlans(vault, today), listRecipes(vault), listPantry(vault)]);
    const add = shoppingFromPlan(plans, recipes, pantry, items, today, newId);
    await update([...items, ...add]);
    setMsg(
      add.length
        ? `Added ${add.length} item${add.length === 1 ? '' : 's'} from this week's plan.`
        : 'Nothing new needed for this week’s plan.',
    );
  };

  const toPantry = async () => {
    for (const i of done)
      await savePantryItem(vault, {
        id: newId(),
        name: i.name[0]!.toUpperCase() + i.name.slice(1),
        qty: 1,
        location: 'fridge',
        addedAt: Date.now(),
      });
    await update(todo);
    setMsg(`Moved ${done.length} to the pantry. Add best-before dates there.`);
  };

  const row = (i: ShoppingItem) => (
    <li key={i.id}>
      <label className="flex items-center gap-3 py-2 text-sm">
        <input
          type="checkbox"
          className="size-5 accent-[var(--food)]"
          checked={i.done}
          onChange={() => update(items.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))}
        />
        <span className={`flex-1 ${i.done ? 'text-ink-2 line-through' : ''}`}>{i.name}</span>
        {i.qty && <span className="text-xs text-ink-2">{i.qty}</span>}
      </label>
    </li>
  );

  return (
    <div className="space-y-4">
      <button
        onClick={fromPlan}
        className="press flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3 font-semibold text-bg"
      >
        <ListPlus size={18} /> Add what this week's plan needs
      </button>
      {msg && <p className="text-center text-sm text-ink-2">{msg}</p>}

      <Card title="Shopping list" tint="var(--food)">
        <form
          className="mb-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            update([...items, { id: newId(), name: name.trim(), done: false }]);
            setName('');
          }}
        >
          <input
            className="flex-1 rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-food"
            placeholder="Add an item"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button aria-label="Add item" className="rounded-xl border border-line px-3">
            <Plus className="size-4" />
          </button>
        </form>
        {todo.length === 0 && done.length === 0 ? (
          <p className="text-sm text-ink-2">Your list is empty. Plan some meals, then add what they need here.</p>
        ) : (
          <ul className="divide-y divide-line">{todo.map(row)}</ul>
        )}
        {done.length > 0 && (
          <>
            <ul className="mt-2 divide-y divide-line border-t border-line">{done.map(row)}</ul>
            <div className="mt-3 flex gap-2 text-sm">
              <button onClick={() => update(todo)} className="flex-1 rounded-xl border border-line py-2">
                Clear ticked
              </button>
              <button onClick={toPantry} className="flex-1 rounded-xl border border-food py-2 font-medium">
                Move ticked to pantry
              </button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
