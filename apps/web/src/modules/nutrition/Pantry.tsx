import { useCallback, useEffect, useState } from 'react';
import { Check, Plus, ScanLine, Trash, X } from 'lucide-react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { Card } from '../../ui/Card';
import { Scanner } from './Scanner';
import {
  LOCATIONS,
  addDays,
  finishOne,
  getStats,
  listPantry,
  savePantryItem,
  savedRate,
  status,
  statusLabel,
  expiringSoon,
  type Location,
  type PantryItem,
  type Stats,
} from './pantry';
import { lookupBarcode, newId } from './store';

const input = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 outline-none focus:border-food';

const BADGE: Record<string, string> = {
  expired: 'bg-danger/20 text-danger',
  today: 'bg-danger/20 text-danger',
  soon: 'bg-food/25 text-food',
  ok: 'bg-surface-2 text-ink-2',
  none: 'bg-surface-2 text-ink-2',
};

export function usePantry() {
  const vault = useVault();
  const [items, setItems] = useState<PantryItem[] | null>(null);
  const [stats, setStats] = useState<Stats>({ used: 0, binned: 0 });
  const reload = useCallback(async () => {
    const [i, s] = await Promise.all([listPantry(vault), getStats(vault, todayId())]);
    setItems(i);
    setStats(s);
  }, [vault]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { vault, items, stats, reload, setStats };
}

function ItemSheet({ initial, onSave, onClose }: { initial?: PantryItem; onSave: (i: PantryItem) => void; onClose: () => void }) {
  const today = todayId();
  const [scan, setScan] = useState(false);
  const [msg, setMsg] = useState('');
  const [it, setIt] = useState<PantryItem>(initial ?? { id: newId(), name: '', qty: 1, location: 'fridge', addedAt: Date.now() });

  const onCode = useCallback(async (code: string) => {
    setScan(false);
    setMsg(`Looking up ${code}…`);
    try {
      const f = await lookupBarcode(code);
      setIt((p) => (f ? { ...p, code, name: f.name, brand: f.brand, food: f } : { ...p, code }));
      setMsg(f ? '' : 'Not in the food database. Type a name instead.');
    } catch {
      setMsg("Couldn't look that up right now. Type a name instead.");
    }
  }, []);

  return (
    <div className="to-screen-bottom fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={initial ? 'Edit item' : 'Add to pantry'}
        className="pb-safe max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{initial ? 'Edit item' : 'Add to pantry'}</h2>
          <button onClick={onClose} aria-label="Close" className="text-ink-2">
            <X className="size-5" />
          </button>
        </div>
        <div className="space-y-3 text-sm">
          {scan ? (
            <Scanner onCode={onCode} />
          ) : (
            !initial && (
              <button
                type="button"
                onClick={() => setScan(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-line py-2.5"
              >
                <ScanLine className="size-4" /> Scan barcode
              </button>
            )
          )}
          {msg && <p className="text-ink-2">{msg}</p>}
          <label className="block">
            Name
            <input
              className={`${input} mt-1`}
              placeholder="e.g. Semi-skimmed milk"
              value={it.name}
              onChange={(e) => setIt({ ...it, name: e.target.value })}
            />
          </label>
          <div>
            Where
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {LOCATIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setIt({ ...it, location: l.id })}
                  className={`rounded-xl border py-2 ${it.location === l.id ? 'border-food bg-food/15 font-semibold' : 'border-line'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            Best before
            <input
              type="date"
              className={`${input} mt-1`}
              value={it.bestBefore ?? ''}
              onChange={(e) => setIt({ ...it, bestBefore: e.target.value || undefined })}
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['+3 days', 3],
              ['+1 week', 7],
              ['+2 weeks', 14],
              ['+1 month', 30],
            ].map(([l, n]) => (
              <button
                key={l}
                type="button"
                onClick={() => setIt({ ...it, bestBefore: addDays(today, n as number) })}
                className="rounded-full border border-line px-3 py-1 text-xs"
              >
                {l}
              </button>
            ))}
            {it.bestBefore && (
              <button
                type="button"
                onClick={() => setIt({ ...it, bestBefore: undefined })}
                className="rounded-full px-3 py-1 text-xs text-ink-2 underline"
              >
                No date
              </button>
            )}
          </div>
          <label className="block">
            How many
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                aria-label="Fewer"
                onClick={() => setIt({ ...it, qty: Math.max(1, it.qty - 1) })}
                className="size-9 rounded-xl border border-line"
              >
                −
              </button>
              <span className="w-8 text-center font-semibold">{it.qty}</span>
              <button
                type="button"
                aria-label="More"
                onClick={() => setIt({ ...it, qty: it.qty + 1 })}
                className="size-9 rounded-xl border border-line"
              >
                +
              </button>
            </div>
          </label>
          <button
            type="button"
            disabled={!it.name.trim()}
            onClick={() => onSave({ ...it, name: it.name.trim() })}
            className="press w-full rounded-full bg-ink py-2.5 font-semibold text-bg disabled:opacity-50"
          >
            {initial ? 'Save' : 'Add to pantry'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({
  item,
  today,
  onEdit,
  onFinish,
}: {
  item: PantryItem;
  today: string;
  onEdit: () => void;
  onFinish: (how: 'used' | 'binned') => void;
}) {
  const s = status(item, today);
  return (
    <li className="flex items-center gap-2 py-2">
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <div className="truncate text-sm font-medium">
          {item.name}
          {item.qty > 1 && <span className="text-ink-2"> × {item.qty}</span>}
        </div>
        {item.brand && <div className="truncate text-xs text-ink-2">{item.brand}</div>}
      </button>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[s]}`}>{statusLabel(item, today)}</span>
      <button
        type="button"
        aria-label={`Used ${item.name}`}
        onClick={() => onFinish('used')}
        className="rounded-lg p-1.5 text-ink-2 hover:text-health"
      >
        <Check className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Binned ${item.name}`}
        onClick={() => onFinish('binned')}
        className="rounded-lg p-1.5 text-ink-2 hover:text-danger"
      >
        <Trash className="size-4" />
      </button>
    </li>
  );
}

export function PantryTab() {
  const { vault, items, stats, reload, setStats } = usePantry();
  const [sheet, setSheet] = useState<{ item?: PantryItem } | null>(null);
  const today = todayId();
  if (!items) return <p className="text-sm text-ink-2">Loading…</p>;
  const soon = expiringSoon(items, today);
  const rate = savedRate(stats);

  const finish = async (i: PantryItem, how: 'used' | 'binned') => {
    setStats(await finishOne(vault, i, how, today));
    await reload();
  };
  const row = (i: PantryItem) => (
    <Row key={i.id} item={i} today={today} onEdit={() => setSheet({ item: i })} onFinish={(h) => finish(i, h)} />
  );

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setSheet({})}
        className="press flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3 font-semibold text-bg"
      >
        <Plus size={18} /> Add to pantry
      </button>

      {soon.length > 0 && (
        <Card title="Use these up" tint="var(--danger)">
          <ul className="divide-y divide-line">{soon.map(row)}</ul>
        </Card>
      )}

      {items.length === 0 ? (
        <Card title="Your pantry">
          <p className="text-sm text-ink-2">
            Add what's in your fridge, freezer and cupboards with a best-before date. Lyfe will flag anything that needs using in the next
            three days, so less goes in the bin. Tap the tick when you've used something, or the bin if it went off.
          </p>
        </Card>
      ) : (
        LOCATIONS.map((l) => {
          const here = items.filter((i) => i.location === l.id && !soon.includes(i));
          return here.length ? (
            <Card key={l.id} title={l.label} action={<span className="text-xs text-ink-2">{here.length}</span>}>
              <ul className="divide-y divide-line">{here.map(row)}</ul>
            </Card>
          ) : null;
        })
      )}

      {rate != null && (
        <Card title="This month">
          <div className="flex items-center gap-4 text-sm">
            <div className="text-3xl font-bold">{rate}%</div>
            <div>
              used before it went off
              <div className="text-xs text-ink-2">
                {stats.used} used · {stats.binned} binned
              </div>
            </div>
          </div>
        </Card>
      )}

      {sheet && (
        <ItemSheet
          initial={sheet.item}
          onClose={() => setSheet(null)}
          onSave={async (i) => {
            await savePantryItem(vault, i);
            setSheet(null);
            await reload();
          }}
        />
      )}
    </div>
  );
}

export type { Location };
