import { useCallback, useEffect, useState } from 'react';
import { useVault } from '../../core/session';
import { todayId } from '../../lib/date';
import { txKey, type ParsedRow } from './csv';
import { categorise, merchantKey, netWorth, type Account, type Income, type Tx } from './model';

const ACCOUNTS = 'finance.accounts';
const TX = 'finance.tx';
const BUDGETS = 'finance.budgets';
const INCOME = 'finance.income';
const RULES = 'finance.rules';
const NETWORTH = 'finance.networth';

export function useFinance() {
  const vault = useVault();
  const [loaded, setLoaded] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [rules, setRules] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<{ date: string; net: number }[]>([]);

  const reload = useCallback(async () => {
    const [a, t, b, i, r, h] = await Promise.all([
      vault.list<Account>(ACCOUNTS),
      vault.list<Tx>(TX),
      vault.get<Record<string, number>>(BUDGETS, 'monthly'),
      vault.list<Income>(INCOME),
      vault.get<Record<string, string>>(RULES, 'learned'),
      vault.list<number>(NETWORTH),
    ]);
    setAccounts(a.map((x) => x.value).sort((x, y) => y.balance - x.balance));
    setTxs(t.map((x) => x.value).sort((x, y) => y.date.localeCompare(x.date)));
    setBudgets(b ?? {});
    setIncomes(i.map((x) => x.value).sort((x, y) => x.date.localeCompare(y.date)));
    setRules(r ?? {});
    setHistory(h.map((x) => ({ date: x.id, net: x.value })).sort((x, y) => x.date.localeCompare(y.date)));
    setLoaded(true);
  }, [vault]);

  useEffect(() => {
    reload();
  }, [reload]);

  /** Records today's net worth so the trend builds up as balances are updated. */
  const snapshot = async (list: Account[]) => vault.put(NETWORTH, todayId(), netWorth(list).net);

  return {
    loaded,
    accounts,
    txs,
    budgets,
    incomes,
    rules,
    history,
    saveAccount: async (a: Account) => {
      await vault.put(ACCOUNTS, a.id, a);
      await snapshot([...accounts.filter((x) => x.id !== a.id), a]);
      await reload();
    },
    deleteAccount: async (a: Account) => {
      await vault.delete(ACCOUNTS, a.id);
      await snapshot(accounts.filter((x) => x.id !== a.id));
      await reload();
    },
    addTx: async (t: Tx) => {
      await vault.put(TX, t.id, t);
      await reload();
    },
    deleteTx: async (t: Tx) => {
      await vault.delete(TX, t.id);
      await reload();
    },
    /** Changes a category and remembers it for that merchant next time. */
    recategorise: async (t: Tx, category: string) => {
      const next = { ...rules, [merchantKey(t.description)]: category };
      await vault.put(RULES, 'learned', next);
      await vault.put(TX, t.id, { ...t, category });
      await reload();
    },
    importRows: async (rows: ParsedRow[]) => {
      const seen = new Set(txs.map(txKey));
      let added = 0;
      for (const r of rows) {
        if (seen.has(txKey(r))) continue;
        seen.add(txKey(r));
        const id = crypto.randomUUID();
        await vault.put(TX, id, { id, date: r.date, amount: r.amount, description: r.description, category: categorise(r.description, r.amount, rules) });
        added++;
      }
      await reload();
      return { added, skipped: rows.length - added };
    },
    saveBudgets: async (b: Record<string, number>) => {
      await vault.put(BUDGETS, 'monthly', b);
      await reload();
    },
    saveIncome: async (i: Income) => {
      await vault.put(INCOME, i.id, i);
      await reload();
    },
    deleteIncome: async (i: Income) => {
      await vault.delete(INCOME, i.id);
      await reload();
    },
  };
}

export type FinanceStore = ReturnType<typeof useFinance>;
