// Finance model: accounts, transactions, budgets and planning. Pure logic, no storage.

export type AccountType = 'current' | 'savings' | 'isa' | 'investment' | 'cash' | 'credit' | 'loan' | 'other';
export const ACCOUNT_TYPES: { id: AccountType; label: string; liability?: boolean }[] = [
  { id: 'current', label: 'Current account' },
  { id: 'savings', label: 'Savings' },
  { id: 'isa', label: 'ISA' },
  { id: 'investment', label: 'Investments' },
  { id: 'cash', label: 'Cash' },
  { id: 'other', label: 'Other asset' },
  { id: 'credit', label: 'Credit card', liability: true },
  { id: 'loan', label: 'Loan or overdraft', liability: true },
];

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Positive amount; liabilities are subtracted in net worth. */
  balance: number;
  updatedAt: string; // YYYY-MM-DD
}

export interface Tx {
  id: string;
  date: string; // YYYY-MM-DD
  /** Negative for money out, positive for money in. */
  amount: number;
  description: string;
  category: string;
}

export interface Income {
  id: string;
  name: string;
  date: string;
  amount: number;
}

export const SPEND_CATEGORIES = [
  'Groceries',
  'Eating out',
  'Going out',
  'Transport',
  'Rent and bills',
  'Sport and fitness',
  'Course and books',
  'Shopping',
  'Subscriptions',
  'Health',
  'Other',
];
export const INCOME_CATEGORIES = ['Student loan', 'Wages', 'Family', 'Refund', 'Other income'];

/** Keyword rules for common UK merchants. User corrections are checked first. */
const BUILT_IN: [RegExp, string][] = [
  [/tesco|sainsbury|aldi|lidl|asda|morrisons|co-?op|waitrose|iceland|m&s food|marks.*spencer.*food|ocado/i, 'Groceries'],
  [/deliveroo|just ?eat|uber ?eats|greggs|mcdonald|kfc|nando|subway|domino|pizza|starbucks|costa|pret|cafe|coffee|burger/i, 'Eating out'],
  [/\bbar\b|\bpub\b|club|wetherspoon|spoons|student union|\bsu\b|lsu|tickets?|fixr|skiddle/i, 'Going out'],
  [/uber|bolt|trainline|\brail\b|national rail|lner|emr|east midlands|avanti|stagecoach|arriva|\bbus\b|kinchbus|parking|petrol|shell|bp |esso|tfl/i, 'Transport'],
  [/rent|unite|accommodation|halls|electric|octopus|british gas|edf|e\.on|water|council tax|vodafone|\bee\b|o2|three|giffgaff|virgin media|broadband/i, 'Rent and bills'],
  [/gym|pure ?gym|the gym|leisure|swim|decathlon|sports direct|whoop|myprotein|strava|lifesaving|\bau\b/i, 'Sport and fitness'],
  [/amazon.*book|waterstones|blackwell|university|lboro|loughborough uni|calculator|stationery/i, 'Course and books'],
  [/netflix|spotify|disney|prime video|apple\.com|icloud|google storage|youtube premium|chatgpt|claude|audible|now tv/i, 'Subscriptions'],
  [/boots|superdrug|pharmacy|dentist|optician|nhs/i, 'Health'],
  [/amazon|asos|primark|h&m|zara|argos|ebay|vinted|currys|apple store|jd sports/i, 'Shopping'],
];

const INCOME_RULES: [RegExp, string][] = [
  [/student loans? company|\bslc\b|student finance/i, 'Student loan'],
  [/salary|wages|payroll|rnli|council|lifeguard/i, 'Wages'],
  [/refund|reversal/i, 'Refund'],
];

/** First word or two of a description, used as the key for learned rules. */
export const merchantKey = (description: string) =>
  description
    .toLowerCase()
    .replace(/[^a-z0-9&\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');

export function categorise(description: string, amount: number, learned: Record<string, string> = {}): string {
  const k = merchantKey(description);
  if (learned[k]) return learned[k]!;
  const rules = amount > 0 ? INCOME_RULES : BUILT_IN;
  for (const [re, cat] of rules) if (re.test(description)) return cat;
  return amount > 0 ? 'Other income' : 'Other';
}

export function netWorth(accounts: Account[]): { assets: number; liabilities: number; net: number } {
  let assets = 0;
  let liabilities = 0;
  for (const a of accounts) {
    if (ACCOUNT_TYPES.find((t) => t.id === a.type)?.liability) liabilities += a.balance;
    else assets += a.balance;
  }
  return { assets: round2(assets), liabilities: round2(liabilities), net: round2(assets - liabilities) };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const monthOf = (date: string) => date.slice(0, 7);

export function spendByCategory(txs: Tx[], month: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of txs) if (monthOf(t.date) === month && t.amount < 0) out[t.category] = round2((out[t.category] ?? 0) - t.amount);
  return out;
}

export const incomeIn = (txs: Tx[], month: string) => round2(txs.filter((t) => monthOf(t.date) === month && t.amount > 0).reduce((s, t) => s + t.amount, 0));

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y!, m!, 0).getDate();
}

/** Budget left this month and what that allows per remaining day (including today). */
export function budgetStatus(budgets: Record<string, number>, txs: Tx[], today: string) {
  const month = monthOf(today);
  const spent = spendByCategory(txs, month);
  const budgeted = Object.entries(budgets).filter(([, v]) => v > 0);
  const total = budgeted.reduce((s, [, v]) => s + v, 0);
  const spentInBudget = budgeted.reduce((s, [c]) => s + (spent[c] ?? 0), 0);
  const daysLeft = daysInMonth(month) - Number(today.slice(8, 10)) + 1;
  const left = round2(total - spentInBudget);
  return {
    total: round2(total),
    spent: round2(spentInBudget),
    left,
    daysLeft,
    perDay: daysLeft > 0 ? round2(Math.max(0, left) / daysLeft) : 0,
    categories: budgeted.map(([c, limit]) => ({ category: c, limit, spent: spent[c] ?? 0 })).sort((a, b) => b.spent / b.limit - a.spent / a.limit),
  };
}

/** How long spending money lasts until the next expected income (e.g. a student loan instalment). */
export function runway(accounts: Account[], incomes: Income[], today: string) {
  const next = incomes.filter((i) => i.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const spendable = round2(accounts.filter((a) => a.type === 'current' || a.type === 'cash').reduce((s, a) => s + a.balance, 0));
  if (!next) return { next: undefined, spendable, days: 0, perDay: null as number | null };
  const days = Math.round((Date.parse(`${next.date}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000);
  return { next, spendable, days, perDay: days > 0 ? round2(spendable / days) : null };
}

export const gbp = (n: number, pence = true) =>
  n.toLocaleString('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: pence ? 2 : 0, maximumFractionDigits: pence ? 2 : 0 });
