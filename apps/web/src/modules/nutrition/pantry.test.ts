import { describe, expect, it } from 'vitest';
import { addDays, byExpiry, savedRate, status, statusLabel, expiringSoon, type PantryItem } from './pantry';

const T = '2026-11-28';
const item = (name: string, bestBefore?: string, location: PantryItem['location'] = 'fridge'): PantryItem => ({
  id: name,
  name,
  qty: 1,
  location,
  bestBefore,
  addedAt: 0,
});

describe('pantry', () => {
  it('classifies expiry', () => {
    expect(status(item('a', '2026-11-27'), T)).toBe('expired');
    expect(status(item('a', T), T)).toBe('today');
    expect(status(item('a', '2026-12-01'), T)).toBe('soon');
    expect(status(item('a', '2026-12-02'), T)).toBe('ok');
    expect(status(item('a'), T)).toBe('none');
    expect(status(item('a', '2026-11-29', 'freezer'), T)).toBe('ok');
  });

  it('labels days in plain words', () => {
    expect(statusLabel(item('a', '2026-11-29'), T)).toBe('Tomorrow');
    expect(statusLabel(item('a', '2026-11-25'), T)).toBe('3 days past');
    expect(statusLabel(item('a', '2027-01-20'), T)).toBe('20 Jan');
  });

  it('sorts soonest first with undated last and builds the use-up list', () => {
    const items = [item('milk', '2026-11-30'), item('rice'), item('eggs', '2026-11-28'), item('cheese', '2026-12-20')];
    expect(items.sort(byExpiry).map((i) => i.name)).toEqual(['eggs', 'milk', 'cheese', 'rice']);
    expect(expiringSoon(items, T).map((i) => i.name)).toEqual(['eggs', 'milk']);
  });

  it('works out the saved rate and adds days across months', () => {
    expect(savedRate({ used: 9, binned: 1 })).toBe(90);
    expect(savedRate({ used: 0, binned: 0 })).toBeNull();
    expect(addDays('2026-11-28', 5)).toBe('2026-12-03');
  });
});
