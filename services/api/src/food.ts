// Food lookup via Open Food Facts (https://world.openfoodfacts.org), normalised
// to per-100 g values. Proxied through the backend so the app gets a stable,
// small response and no CORS surprises.

export const OFF_BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_quantity,serving_size';
const UA = 'Lyfe/1.0 (personal nutrition app)';

export interface Food {
  code: string;
  name: string;
  brand?: string;
  /** Nutrition per 100 g (or 100 ml). */
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  /** Grams in one serving, when known. */
  servingG?: number;
  servingLabel?: string;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  serving_quantity?: number | string;
  serving_size?: string;
  nutriments?: Record<string, number | string | undefined>;
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Convert an Open Food Facts product; returns null if it has no usable energy value. */
export function normalise(p: OffProduct): Food | null {
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal == null) {
    const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']);
    if (kj != null) kcal = kj / 4.184;
  }
  const name = (p.product_name_en || p.product_name || '').trim();
  if (kcal == null || !name || !p.code) return null;
  const serving = num(p.serving_quantity);
  return {
    code: p.code,
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    per100: {
      kcal: Math.round(kcal),
      protein: r1(num(n['proteins_100g']) ?? 0),
      carbs: r1(num(n['carbohydrates_100g']) ?? 0),
      fat: r1(num(n['fat_100g']) ?? 0),
    },
    servingG: serving && serving > 0 ? serving : undefined,
    servingLabel: p.serving_size?.trim() || undefined,
  };
}

export async function searchFoods(q: string, fetchFn: typeof fetch): Promise<Food[]> {
  const u = new URL(`${OFF_BASE}/cgi/search.pl`);
  u.searchParams.set('search_terms', q);
  u.searchParams.set('search_simple', '1');
  u.searchParams.set('action', 'process');
  u.searchParams.set('json', '1');
  u.searchParams.set('page_size', '25');
  u.searchParams.set('fields', FIELDS);
  const res = await fetchFn(u.toString(), { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Open Food Facts search failed: ${res.status}`);
  const data = (await res.json()) as { products?: OffProduct[] };
  return (data.products ?? []).map(normalise).filter((f): f is Food => f !== null);
}

export async function lookupBarcode(code: string, fetchFn: typeof fetch): Promise<Food | null> {
  const res = await fetchFn(`${OFF_BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, {
    headers: { 'User-Agent': UA },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts lookup failed: ${res.status}`);
  const data = (await res.json()) as { status?: number; product?: OffProduct };
  if (data.status === 0 || !data.product) return null;
  return normalise({ ...data.product, code: data.product.code ?? code });
}
