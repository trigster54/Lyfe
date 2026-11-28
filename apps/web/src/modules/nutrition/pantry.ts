import type { Vault } from '../../lib/vault';
import type { Food } from './store';

export const PANTRY = 'nutrition.pantry';
export const PANTRY_STATS = 'nutrition.pantrystats';

export type Location = 'fridge' | 'freezer' | 'cupboard';
export const LOCATIONS: { id: Location; label: string }[] = [
  { id: 'fridge', label: 'Fridge' },
  { id: 'freezer', label: 'Freezer' },
  { id: 'cupboard', label: 'Cupboard' },
];

export interface PantryItem {
  id: string;
  name: string;
  brand?: string;
  code?: string;
  qty: number;
  location: Location;
  /** YYYY-MM-DD, best-before or use-by. */
  bestBefore?: string;
  addedAt: number;
  food?: Food;
}

export type Status = 'expired' | 'today' | 'soon' | 'ok' | 'none';

export function daysLeft(bestBefore: string, today: string): number {
  return Math.round((Date.parse(bestBefore) - Date.parse(today)) / 86_400_000);
}

/** "soon" means within 3 days. Freezer items are only flagged once past the date. */
export function status(item: Pick<PantryItem, 'bestBefore' | 'location'>, today: string): Status {
  if (!item.bestBefore) return 'none';
  const d = daysLeft(item.bestBefore, today);
  if (d < 0) return 'expired';
  if (item.location === 'freezer') return 'ok';
  if (d === 0) return 'today';
  return d <= 3 ? 'soon' : 'ok';
}

export function statusLabel(item: PantryItem, today: string): string {
  if (!item.bestBefore) return 'No date';
  const d = daysLeft(item.bestBefore, today);
  if (d < -1) return `${-d} days past`;
  if (d === -1) return '1 day past';
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 14) return `${d} days`;
  return new Date(item.bestBefore).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Soonest first; undated items last, then by name. */
export function byExpiry(a: PantryItem, b: PantryItem): number {
  if (a.bestBefore && b.bestBefore) return a.bestBefore.localeCompare(b.bestBefore) || a.name.localeCompare(b.name);
  if (a.bestBefore) return -1;
  if (b.bestBefore) return 1;
  return a.name.localeCompare(b.name);
}

/** Items to use up: expiring today or within 3 days (and anything already past). */
export function expiringSoon(items: PantryItem[], today: string): PantryItem[] {
  return items.filter((i) => ['expired', 'today', 'soon'].includes(status(i, today))).sort(byExpiry);
}

export interface Stats {
  used: number;
  binned: number;
}

export const monthId = (today: string) => today.slice(0, 7);

/** Share of finished items that were used rather than binned, as a whole percent. */
export const savedRate = (s: Stats) => (s.used + s.binned ? Math.round((s.used / (s.used + s.binned)) * 100) : null);

// --- storage -----------------------------------------------------------------------

export async function listPantry(v: Vault): Promise<PantryItem[]> {
  return (await v.list<PantryItem>(PANTRY)).map((r) => r.value).sort(byExpiry);
}

export const savePantryItem = (v: Vault, i: PantryItem) => v.put(PANTRY, i.id, i);

export async function getStats(v: Vault, today: string): Promise<Stats> {
  return (await v.get<Stats>(PANTRY_STATS, monthId(today))) ?? { used: 0, binned: 0 };
}

/**
 * Takes one off an item (or removes it when the last one goes) and counts it
 * as used or binned for this month.
 */
export async function finishOne(v: Vault, item: PantryItem, how: 'used' | 'binned', today: string): Promise<Stats> {
  if (item.qty > 1) await v.put(PANTRY, item.id, { ...item, qty: item.qty - 1 });
  else await v.delete(PANTRY, item.id);
  const s = await getStats(v, today);
  const next = { ...s, [how]: s[how] + 1 };
  await v.put(PANTRY_STATS, monthId(today), next);
  return next;
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
}
