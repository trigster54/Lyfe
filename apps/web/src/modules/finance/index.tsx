import { Tabs } from '../../ui/Tabs';
import { useState } from 'react';
import { Plus, Trash2, Upload, Wallet } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { LyfeModule } from '../../core/modules';
import { todayId } from '../../lib/date';
import { Card, PageHeader } from '../../ui/Card';
import { parseStatement } from './csv';
import {
  ACCOUNT_TYPES,
  INCOME_CATEGORIES,
  SPEND_CATEGORIES,
  budgetStatus,
  categorise,
  gbp,
  incomeIn,
  monthOf,
  netWorth,
  runway,
  spendByCategory,
  type Account,
  type AccountType,
} from './model';
import { useFinance, type FinanceStore } from './store';

const field = 'rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-sm outline-none focus:border-money';
const primary = 'rounded-xl bg-money py-2.5 font-semibold text-[#10262a] disabled:opacity-50';
const newId = () => crypto.randomUUID();
const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
      <div className={`h-full rounded-full ${value > max ? 'bg-danger' : 'bg-money'}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Sparkline({ points }: { points: { date: string; net: number }[] }) {
  if (points.length < 2) return null;
  const w = 300;
  const h = 60;
  const vals = points.map((p) => p.net);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const x = (i: number) => (i / (points.length - 1)) * (w - 8) + 4;
  const y = (v: number) => (max === min ? h / 2 : h - 4 - ((v - min) / (max - min)) * (h - 8));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 w-full" role="img" aria-label="Net worth over time">
      <polyline fill="none" stroke="var(--money)" strokeWidth={2} points={points.map((p, i) => `${x(i)},${y(p.net)}`).join(' ')} />
    </svg>
  );
}

// --- Overview --------------------------------------------------------------------------

function OverviewTab({ f }: { f: FinanceStore }) {
  const today = todayId();
  const nw = netWorth(f.accounts);
  const b = budgetStatus(f.budgets, f.txs, today);
  const r = runway(f.accounts, f.incomes, today);
  const month = monthOf(today);
  const spent = Object.values(spendByCategory(f.txs, month)).reduce((s, v) => s + v, 0);
  return (
    <div className="space-y-4">
      {!f.accounts.length && !f.txs.length && (
        <Card title="Get started" tint="var(--money)">
          <ol className="list-inside list-decimal space-y-1 text-sm text-ink-2">
            <li>Add your accounts and balances in Accounts.</li>
            <li>Import a statement (Monzo, Starling or most UK banks export CSV) or add spending by hand.</li>
            <li>Set monthly budgets and your next student loan date.</li>
          </ol>
        </Card>
      )}
      <Card title="Net worth" tint="var(--money)">
        <div className="text-3xl font-bold">{gbp(nw.net)}</div>
        <div className="text-xs text-ink-2">
          {gbp(nw.assets)} assets{nw.liabilities ? ` · ${gbp(nw.liabilities)} owed` : ''}
        </div>
        <Sparkline points={f.history} />
      </Card>
      {b.total > 0 && (
        <Card title="This month's budget" tint="var(--money)">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-bold">{gbp(b.left)}</span>{' '}
              <span className="text-sm text-ink-2">left of {gbp(b.total, false)}</span>
            </div>
            <div className="text-right text-sm">
              <b>{gbp(b.perDay)}</b>
              <div className="text-xs text-ink-2">a day for {b.daysLeft} days</div>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {b.categories.slice(0, 5).map((c) => (
              <li key={c.category}>
                <div className="mb-1 flex justify-between text-xs">
                  <span>{c.category}</span>
                  <span className={c.spent > c.limit ? 'font-semibold text-danger' : 'text-ink-2'}>
                    {gbp(c.spent, false)} / {gbp(c.limit, false)}
                  </span>
                </div>
                <Bar value={c.spent} max={c.limit} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Until your next money in" tint="var(--money)">
        {r.next ? (
          <div className="text-sm">
            <div>
              <b>{r.next.name}</b> ({gbp(r.next.amount, false)}) in <b>{r.days} days</b> on {shortDate(r.next.date)}.
            </div>
            <div className="mt-1 text-ink-2">
              {gbp(r.spendable)} in current accounts and cash
              {r.perDay != null && (
                <>
                  {' '}
                  is <b className="text-ink">{gbp(r.perDay)} a day</b> until then.
                </>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-2">
            Add your next student loan instalment or pay day in Budgets to see how far your money needs to stretch.
          </p>
        )}
      </Card>
      <Card title={new Date(`${month}-15`).toLocaleDateString('en-GB', { month: 'long' })}>
        <div className="grid grid-cols-2 gap-2 text-center text-sm">
          <div className="rounded-xl bg-surface-2 py-2">
            <div className="font-bold">{gbp(spent)}</div>
            <div className="text-xs text-ink-2">Spent</div>
          </div>
          <div className="rounded-xl bg-surface-2 py-2">
            <div className="font-bold">{gbp(incomeIn(f.txs, month))}</div>
            <div className="text-xs text-ink-2">In</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

// --- Spending ----------------------------------------------------------------------------

function AddTx({ f, onDone }: { f: FinanceStore; onDone: () => void }) {
  const [t, setT] = useState({ description: '', amount: '', date: todayId(), income: false, category: '' });
  const amount = Number(t.amount) || 0;
  const suggested = t.description ? categorise(t.description, t.income ? 1 : -1, f.rules) : '';
  return (
    <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <div className="grid grid-cols-2 rounded-lg bg-surface-2 p-1 text-xs">
        {[false, true].map((inc) => (
          <button
            key={String(inc)}
            onClick={() => setT({ ...t, income: inc, category: '' })}
            className={`rounded-md py-1 ${t.income === inc ? 'bg-surface font-semibold' : 'text-ink-2'}`}
          >
            {inc ? 'Money in' : 'Spent'}
          </button>
        ))}
      </div>
      <input
        aria-label="What"
        className={`${field} w-full`}
        placeholder={t.income ? 'e.g. Lifeguard wages' : 'e.g. Tesco'}
        value={t.description}
        onChange={(e) => setT({ ...t, description: e.target.value })}
      />
      <div className="flex gap-2">
        <input
          aria-label="Amount"
          inputMode="decimal"
          className={`${field} w-28`}
          placeholder="£"
          value={t.amount}
          onChange={(e) => setT({ ...t, amount: e.target.value })}
        />
        <input
          aria-label="Date"
          type="date"
          className={`${field} flex-1`}
          value={t.date}
          onChange={(e) => setT({ ...t, date: e.target.value })}
        />
      </div>
      <select
        aria-label="Category"
        className={`${field} w-full`}
        value={t.category || suggested}
        onChange={(e) => setT({ ...t, category: e.target.value })}
      >
        {(t.income ? INCOME_CATEGORIES : SPEND_CATEGORIES).map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <div className="flex gap-2">
        <button onClick={onDone} className="flex-1 rounded-xl border border-line py-2">
          Cancel
        </button>
        <button
          disabled={!amount || !t.description.trim()}
          onClick={async () => {
            await f.addTx({
              id: newId(),
              date: t.date,
              amount: t.income ? Math.abs(amount) : -Math.abs(amount),
              description: t.description.trim(),
              category: t.category || suggested || (t.income ? 'Other income' : 'Other'),
            });
            onDone();
          }}
          className={`flex-[2] ${primary}`}
        >
          Add
        </button>
      </div>
    </div>
  );
}

function ImportCsv({ f }: { f: FinanceStore }) {
  const [msg, setMsg] = useState('');
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line py-2.5 text-sm text-ink-2">
      <Upload className="size-4" /> {msg || 'Import a bank statement (.csv)'}
      <input
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const { rows, format } = parseStatement(await file.text());
          if (!rows.length) setMsg("Couldn't read that file. It needs a Date column and an amount.");
          else {
            const { added, skipped } = await f.importRows(rows);
            setMsg(`${format}: added ${added}${skipped ? `, skipped ${skipped} already imported` : ''}`);
          }
          e.target.value = '';
        }}
      />
    </label>
  );
}

function SpendingTab({ f }: { f: FinanceStore }) {
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState('');
  const shown = f.txs.filter((t) => !filter || t.category === filter).slice(0, 100);
  const cats = [...new Set(f.txs.map((t) => t.category))].sort();
  return (
    <div className="space-y-4">
      {adding ? (
        <AddTx f={f} onDone={() => setAdding(false)} />
      ) : (
        <button onClick={() => setAdding(true)} className={`flex w-full items-center justify-center gap-2 ${primary}`}>
          <Plus className="size-4" /> Add spending or income
        </button>
      )}
      <ImportCsv f={f} />
      {f.txs.length > 0 && (
        <Card
          title="Transactions"
          action={
            <select aria-label="Filter" className={`${field} py-0.5 text-xs`} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          }
        >
          <ul className="divide-y divide-line">
            {shown.map((t) => (
              <li key={t.id} className="flex items-center gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate">{t.description}</div>
                  <div className="flex items-center gap-1 text-xs text-ink-2">
                    {shortDate(t.date)} ·
                    <select
                      aria-label={`Category for ${t.description}`}
                      className="max-w-36 truncate bg-transparent text-xs text-ink-2 outline-none"
                      value={t.category}
                      onChange={(e) => f.recategorise(t, e.target.value)}
                    >
                      {[...(t.amount > 0 ? INCOME_CATEGORIES : SPEND_CATEGORIES)].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <span className={`shrink-0 font-medium ${t.amount > 0 ? 'text-health' : ''}`}>
                  {t.amount > 0 ? `+${gbp(t.amount)}` : gbp(-t.amount)}
                </span>
                <button aria-label={`Delete ${t.description}`} onClick={() => f.deleteTx(t)} className="p-1 text-ink-2">
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-2">Change a category and Lyfe will use it for that shop next time.</p>
        </Card>
      )}
    </div>
  );
}

// --- Budgets and income ----------------------------------------------------------------------

function BudgetsTab({ f }: { f: FinanceStore }) {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(SPEND_CATEGORIES.map((c) => [c, f.budgets[c] ? String(f.budgets[c]) : ''])),
  );
  const [saved, setSaved] = useState(false);
  const [inc, setInc] = useState({ name: 'Student loan', date: '', amount: '' });
  const today = todayId();
  return (
    <div className="space-y-4">
      <Card title="Monthly budgets" tint="var(--money)">
        <ul className="space-y-1.5">
          {SPEND_CATEGORIES.map((c) => (
            <li key={c} className="flex items-center justify-between gap-2 text-sm">
              <span>{c}</span>
              <span className="flex items-center gap-1">
                £
                <input
                  aria-label={`${c} budget`}
                  inputMode="decimal"
                  className={`${field} w-20 text-right`}
                  value={draft[c]}
                  onChange={(e) => {
                    setDraft({ ...draft, [c]: e.target.value });
                    setSaved(false);
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
        <button
          onClick={async () => {
            await f.saveBudgets(
              Object.fromEntries(
                Object.entries(draft)
                  .map(([k, v]) => [k, Number(v) || 0])
                  .filter(([, v]) => (v as number) > 0),
              ),
            );
            setSaved(true);
          }}
          className={`mt-3 w-full ${primary}`}
        >
          {saved ? 'Saved' : 'Save budgets'}
        </button>
      </Card>
      <Card title="Expected money in" tint="var(--money)">
        <ul className="divide-y divide-line">
          {f.incomes
            .filter((i) => i.date >= today)
            .map((i) => (
              <li key={i.id} className="flex items-center gap-2 py-1.5 text-sm">
                <span className="flex-1">{i.name}</span>
                <span className="text-xs text-ink-2">{shortDate(i.date)}</span>
                <span className="w-20 text-right">{gbp(i.amount, false)}</span>
                <button aria-label={`Delete ${i.name}`} onClick={() => f.deleteIncome(i)} className="p-1 text-ink-2">
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
        </ul>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            aria-label="Income name"
            className={`${field} col-span-2`}
            value={inc.name}
            onChange={(e) => setInc({ ...inc, name: e.target.value })}
          />
          <input
            aria-label="Income date"
            type="date"
            className={field}
            value={inc.date}
            onChange={(e) => setInc({ ...inc, date: e.target.value })}
          />
          <input
            aria-label="Income amount"
            inputMode="decimal"
            placeholder="£"
            className={field}
            value={inc.amount}
            onChange={(e) => setInc({ ...inc, amount: e.target.value })}
          />
        </div>
        <button
          disabled={!inc.name.trim() || !inc.date || !(Number(inc.amount) > 0)}
          onClick={async () => {
            await f.saveIncome({ id: newId(), name: inc.name.trim(), date: inc.date, amount: Number(inc.amount) });
            setInc({ name: 'Student loan', date: '', amount: '' });
          }}
          className={`mt-2 w-full ${primary}`}
        >
          Add
        </button>
        <p className="mt-2 text-xs text-ink-2">
          Your Student Finance account shows the dates and amounts of each instalment. Add summer lifeguard pay days here too.
        </p>
      </Card>
    </div>
  );
}

// --- Accounts ---------------------------------------------------------------------------

function AccountForm({ f, initial, onDone }: { f: FinanceStore; initial?: Account; onDone: () => void }) {
  const [a, setA] = useState({
    name: initial?.name ?? '',
    type: initial?.type ?? ('current' as AccountType),
    balance: initial ? String(initial.balance) : '',
  });
  return (
    <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <input
        aria-label="Account name"
        className={`${field} w-full`}
        placeholder="e.g. Monzo, Lifetime ISA"
        value={a.name}
        onChange={(e) => setA({ ...a, name: e.target.value })}
      />
      <div className="flex gap-2">
        <select
          aria-label="Account type"
          className={`${field} flex-1`}
          value={a.type}
          onChange={(e) => setA({ ...a, type: e.target.value as AccountType })}
        >
          {ACCOUNT_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <input
          aria-label="Balance"
          inputMode="decimal"
          placeholder="£"
          className={`${field} w-28`}
          value={a.balance}
          onChange={(e) => setA({ ...a, balance: e.target.value })}
        />
      </div>
      <div className="flex gap-2">
        {initial && (
          <button
            onClick={async () => {
              await f.deleteAccount(initial);
              onDone();
            }}
            className="rounded-xl border border-line px-3 py-2 text-danger"
          >
            Delete
          </button>
        )}
        <button onClick={onDone} className="flex-1 rounded-xl border border-line py-2">
          Cancel
        </button>
        <button
          disabled={!a.name.trim() || a.balance === '' || Number.isNaN(Number(a.balance))}
          onClick={async () => {
            await f.saveAccount({
              id: initial?.id ?? newId(),
              name: a.name.trim(),
              type: a.type,
              balance: Math.abs(Number(a.balance)),
              updatedAt: todayId(),
            });
            onDone();
          }}
          className={`flex-[2] ${primary}`}
        >
          Save
        </button>
      </div>
    </div>
  );
}

function AccountsTab({ f }: { f: FinanceStore }) {
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  return (
    <div className="space-y-4">
      {editing ? (
        <AccountForm f={f} initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
      ) : (
        <button onClick={() => setEditing('new')} className={`flex w-full items-center justify-center gap-2 ${primary}`}>
          <Plus className="size-4" /> Add an account or asset
        </button>
      )}
      {f.accounts.length > 0 && (
        <Card title="Accounts">
          <ul className="divide-y divide-line">
            {f.accounts.map((a) => {
              const t = ACCOUNT_TYPES.find((x) => x.id === a.type)!;
              return (
                <li key={a.id}>
                  <button onClick={() => setEditing(a)} className="flex w-full items-center gap-2 py-2 text-left text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{a.name}</div>
                      <div className="text-xs text-ink-2">
                        {t.label} · updated {shortDate(a.updatedAt)}
                      </div>
                    </div>
                    <span className={t.liability ? 'text-danger' : ''}>{t.liability ? `−${gbp(a.balance)}` : gbp(a.balance)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-ink-2">Tap an account to update its balance. Each update adds a point to your net worth trend.</p>
        </Card>
      )}
    </div>
  );
}

// --- Screen and card ---------------------------------------------------------------------

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'spending', label: 'Spending' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'accounts', label: 'Accounts' },
] as const;

function FinanceScreen() {
  const f = useFinance();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview';
  return (
    <>
      <PageHeader title="Finance" subtitle="Accounts, spending and budgets" />
      <Tabs tabs={TABS} value={tab} onChange={(id) => setParams(id === 'overview' ? {} : { tab: id }, { replace: true })} />
      {!f.loaded ? (
        <p className="text-sm text-ink-2">Loading…</p>
      ) : tab === 'overview' ? (
        <OverviewTab f={f} />
      ) : tab === 'spending' ? (
        <SpendingTab f={f} />
      ) : tab === 'budgets' ? (
        <BudgetsTab f={f} />
      ) : (
        <AccountsTab f={f} />
      )}
    </>
  );
}

function FinanceCard() {
  const f = useFinance();
  if (!f.loaded) return null;
  const today = todayId();
  const b = budgetStatus(f.budgets, f.txs, today);
  const r = runway(f.accounts, f.incomes, today);
  return (
    <Card title="Money" tint="var(--money)">
      <Link to="/finance" className="block space-y-1 text-sm">
        {b.total > 0 && (
          <div>
            <b>{gbp(b.left)}</b> left this month, about <b>{gbp(b.perDay)}</b> a day
          </div>
        )}
        {r.next && r.perDay != null && (
          <div className="text-ink-2">
            {r.days} days to {r.next.name.toLowerCase()}: {gbp(r.perDay)} a day
          </div>
        )}
        {b.total === 0 && !r.next && <span className="text-ink-2">Set a budget or your next loan date in Money.</span>}
      </Link>
    </Card>
  );
}

export const finance: LyfeModule = {
  id: 'finance',
  name: 'Finance',
  shortName: 'Money',
  icon: Wallet,
  tint: 'var(--money)',
  phase: 4,
  Screen: FinanceScreen,
  OverviewCard: FinanceCard,
};
