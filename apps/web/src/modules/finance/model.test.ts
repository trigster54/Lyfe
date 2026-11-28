import { describe, expect, it } from 'vitest';
import { parseStatement, toIsoDate } from './csv';
import { budgetStatus, categorise, merchantKey, netWorth, runway, spendByCategory, type Account, type Tx } from './model';

const acc = (id: string, type: Account['type'], balance: number): Account => ({ id, name: id, type, balance, updatedAt: '2026-11-28' });
const tx = (date: string, amount: number, category: string): Tx => ({ id: `${date}${amount}`, date, amount, description: category, category });

describe('finance model', () => {
  it('categorises UK merchants and learns corrections', () => {
    expect(categorise('TESCO STORES 3021', -12.4)).toBe('Groceries');
    expect(categorise('Deliveroo', -18)).toBe('Eating out');
    expect(categorise('Trainline.com', -24)).toBe('Transport');
    expect(categorise('STUDENT LOANS COMPANY', 1500)).toBe('Student loan');
    expect(categorise('Random Shop Ltd', -5)).toBe('Other');
    expect(categorise('Random Shop Ltd', -5, { [merchantKey('Random Shop Ltd')]: 'Shopping' })).toBe('Shopping');
  });

  it('nets assets against liabilities', () => {
    expect(netWorth([acc('a', 'current', 500), acc('b', 'isa', 1000), acc('c', 'credit', 200)])).toEqual({ assets: 1500, liabilities: 200, net: 1300 });
  });

  it('tracks budgets and safe spending per day', () => {
    const txs = [tx('2026-11-03', -60, 'Groceries'), tx('2026-11-20', -40, 'Groceries'), tx('2026-11-21', -30, 'Going out'), tx('2026-10-30', -99, 'Groceries'), tx('2026-11-01', 500, 'Wages')];
    expect(spendByCategory(txs, '2026-11')).toEqual({ Groceries: 100, 'Going out': 30 });
    const s = budgetStatus({ Groceries: 160, 'Going out': 40, Transport: 0 }, txs, '2026-11-28');
    expect(s).toMatchObject({ total: 200, spent: 130, left: 70, daysLeft: 3 });
    expect(s.perDay).toBe(23.33);
    expect(s.categories[0]!.category).toBe('Going out');
  });

  it('works out the runway to the next loan instalment', () => {
    const r = runway([acc('a', 'current', 300), acc('s', 'savings', 2000)], [{ id: 'i', name: 'Loan', date: '2027-01-18', amount: 1500 }], '2026-11-28');
    expect(r).toMatchObject({ spendable: 300, days: 51, perDay: 5.88 });
  });
});

describe('CSV import', () => {
  it('reads dates in UK formats', () => {
    expect(toIsoDate('03/11/2026')).toBe('2026-11-03');
    expect(toIsoDate('2026-11-03T10:00:00Z')).toBe('2026-11-03');
    expect(toIsoDate('3 Nov 2026')).toBe('2026-11-03');
  });

  it('parses a Monzo export', () => {
    const csv = `Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency\ntx_1,03/11/2026,12:01:00,Card payment,Tesco,🛒,Groceries,-12.40,GBP\ntx_2,04/11/2026,09:00:00,Faster payment,"Smith, J",,Transfers,25.00,GBP\n`;
    const { rows, format } = parseStatement(csv);
    expect(format).toBe('Monzo');
    expect(rows).toEqual([
      { date: '2026-11-03', amount: -12.4, description: 'Tesco', bankCategory: 'Groceries' },
      { date: '2026-11-04', amount: 25, description: 'Smith, J', bankCategory: 'Transfers' },
    ]);
  });

  it('parses a paid in / paid out statement', () => {
    const csv = `Date,Description,Paid out,Paid in,Balance\n05/11/2026,CARD PAYMENT TO SAINSBURYS,"£1,020.50",,100.00\n06/11/2026,STUDENT LOANS CO,,1500.00,1600.00\n`;
    const { rows } = parseStatement(csv);
    expect(rows.map((r) => r.amount)).toEqual([-1020.5, 1500]);
  });
});
