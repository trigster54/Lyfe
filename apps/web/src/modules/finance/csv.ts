// Bank statement CSV import. Handles Monzo, Starling and the common
// "Date, Description, Amount" or "Paid out / Paid in" layouts used by UK banks.

export interface ParsedRow {
  date: string; // YYYY-MM-DD
  amount: number;
  description: string;
  bankCategory?: string;
}

/** Splits CSV text into rows, respecting quoted fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

export function toIsoDate(v: string): string | null {
  const s = v.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = m[3]!.length === 2 ? `20${m[3]}` : m[3]!;
    return `${y}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  }
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/);
  if (m) {
    const mo = months.indexOf(m[2]!.toLowerCase()) + 1;
    if (mo) return `${m[3]}-${String(mo).padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  }
  return null;
}

const money = (v?: string) => {
  if (v == null) return NaN;
  const s = v.replace(/[£,\s]/g, '');
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s);
  const n = Number(s.replace(/[()]/g, ''));
  return neg ? -n : n;
};

export function parseStatement(text: string): { rows: ParsedRow[]; format: string } {
  const all = parseCsv(text.replace(/^﻿/, ''));
  const headerAt = all.findIndex((r) => r.some((c) => /^\s*date\s*$/i.test(c)) || r.some((c) => /transaction date/i.test(c)));
  if (headerAt < 0) return { rows: [], format: 'unknown' };
  const head = all[headerAt]!.map((h) => h.trim().toLowerCase());
  const col = (...names: (string | RegExp)[]) => head.findIndex((h) => names.some((n) => (typeof n === 'string' ? h === n : n.test(h))));

  const iDate = col('date', 'transaction date', /^date/);
  const iDesc = col('name', 'counter party', 'description', 'transaction description', 'merchant', 'details', 'payee', /description/);
  const iRef = col('reference', 'notes and #tags');
  const iAmount = col('amount', 'amount (gbp)', 'value', /^amount/);
  const iOut = col('paid out', 'money out', 'debit', 'debit amount', /paid out|money out|debit/);
  const iIn = col('paid in', 'money in', 'credit', 'credit amount', /paid in|money in|credit/);
  const iCat = col('category', 'spending category');
  const format = head.includes('emoji') ? 'Monzo' : head.includes('counter party') ? 'Starling' : iAmount >= 0 ? 'Amount column' : 'Paid in / out';

  const rows: ParsedRow[] = [];
  for (const r of all.slice(headerAt + 1)) {
    const date = toIsoDate(r[iDate] ?? '');
    if (!date) continue;
    let amount = iAmount >= 0 ? money(r[iAmount]) : NaN;
    if (Number.isNaN(amount)) {
      const out = money(r[iOut]);
      const inn = money(r[iIn]);
      amount = (Number.isNaN(inn) ? 0 : Math.abs(inn)) - (Number.isNaN(out) ? 0 : Math.abs(out));
    }
    if (!amount) continue;
    const description = [r[iDesc], iDesc < 0 ? r[iRef] : undefined].filter(Boolean).join(' ').trim() || (r[iRef] ?? '').trim() || 'Transaction';
    rows.push({ date, amount: Math.round(amount * 100) / 100, description, bankCategory: iCat >= 0 ? r[iCat]?.trim() || undefined : undefined });
  }
  return { rows, format };
}

/** Identity used to skip rows already imported. */
export const txKey = (r: { date: string; amount: number; description: string }) => `${r.date}|${r.amount.toFixed(2)}|${r.description.toLowerCase()}`;
