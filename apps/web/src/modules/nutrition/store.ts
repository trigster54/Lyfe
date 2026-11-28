import { API_URL } from '../../config';
import type { Vault } from '../../lib/vault';
import type { Profile, Totals } from './targets';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snacks' },
];

export function mealForNow(h = new Date().getHours()): Meal {
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
}

/** A food from Open Food Facts or one you typed in (per 100 g, or per serving for quick adds). */
export interface Food {
  code: string;
  name: string;
  brand?: string;
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  servingG?: number;
  servingLabel?: string;
}

export interface Entry extends Totals {
  id: string;
  name: string;
  brand?: string;
  grams?: number;
  meal: Meal;
  at: number;
  /** Ingredients, for meals typed in line by line. */
  items?: { name: string; grams: number; kcal: number }[];
}

export interface DayLog {
  entries: Entry[];
}

export const PROFILE = 'nutrition.profile';
const LOG = 'nutrition.log';
const RECENT = 'nutrition.recent';

export const getProfile = (v: Vault) => v.get<Profile>(PROFILE, 'me');
export const saveProfile = (v: Vault, p: Profile) => v.put(PROFILE, 'me', p);

export async function getDay(v: Vault, date: string): Promise<DayLog> {
  return (await v.get<DayLog>(LOG, date)) ?? { entries: [] };
}

export async function addEntry(v: Vault, date: string, e: Entry, food?: Food): Promise<DayLog> {
  const day = await getDay(v, date);
  const next = { entries: [...day.entries, e] };
  await v.put(LOG, date, next);
  if (food) {
    const recent = (await v.get<Food[]>(RECENT, 'list')) ?? [];
    await v.put(RECENT, 'list', [food, ...recent.filter((f) => f.code !== food.code)].slice(0, 30));
  }
  return next;
}

export async function removeEntry(v: Vault, date: string, id: string): Promise<DayLog> {
  const day = await getDay(v, date);
  const next = { entries: day.entries.filter((e) => e.id !== id) };
  await v.put(LOG, date, next);
  return next;
}

export const getRecent = async (v: Vault) => (await v.get<Food[]>(RECENT, 'list')) ?? [];

export function totals(entries: Entry[]): Totals {
  const t = entries.reduce(
    (a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
}

/** Nutrition for `grams` of a food. */
export function portion(f: Food, grams: number): Totals {
  const k = grams / 100;
  return {
    kcal: Math.round(f.per100.kcal * k),
    protein: Math.round(f.per100.protein * k * 10) / 10,
    carbs: Math.round(f.per100.carbs * k * 10) / 10,
    fat: Math.round(f.per100.fat * k * 10) / 10,
  };
}

export const newId = () => crypto.randomUUID();

// --- Food lookup through the Lyfe backend (Open Food Facts) -----------------------

export async function searchFoods(q: string): Promise<Food[]> {
  const res = await fetch(`${API_URL}/food/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error('search failed');
  return ((await res.json()) as { foods: Food[] }).foods;
}

export async function lookupBarcode(code: string): Promise<Food | null> {
  const res = await fetch(`${API_URL}/food/barcode/${encodeURIComponent(code)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('lookup failed');
  return ((await res.json()) as { food: Food }).food;
}
