// WHOOP data for the Health module: fetched through the Lyfe backend and cached,
// encrypted, in the vault so it is available offline.

import { API_URL } from '../../config';
import type { Vault } from '../../lib/vault';

export const WHOOP = 'health.whoop';

// --- Raw API v2 shapes (only the fields we use) ---------------------------------

interface Page<T> {
  records: T[];
  next_token?: string | null;
}

interface RawRecovery {
  cycle_id: number;
  sleep_id?: string;
  created_at: string;
  score_state: string;
  score?: {
    recovery_score: number;
    resting_heart_rate: number;
    hrv_rmssd_milli: number;
    spo2_percentage?: number;
    skin_temp_celsius?: number;
  };
}

interface RawCycle {
  id: number;
  start: string;
  end?: string | null;
  score_state: string;
  score?: { strain: number; kilojoule: number; average_heart_rate: number; max_heart_rate: number };
}

interface RawSleep {
  id: string;
  start: string;
  end: string;
  nap: boolean;
  score_state: string;
  score?: {
    stage_summary: {
      total_in_bed_time_milli: number;
      total_awake_time_milli: number;
    };
    sleep_performance_percentage?: number;
    sleep_efficiency_percentage?: number;
    respiratory_rate?: number;
  };
}

interface RawWorkout {
  id: string;
  start: string;
  end: string;
  sport_name?: string;
  score_state: string;
  score?: { strain: number; average_heart_rate: number; max_heart_rate: number };
}

// --- What the app stores and shows ----------------------------------------------

export interface WhoopDay {
  /** Local date the WHOOP cycle started on, YYYY-MM-DD. */
  date: string;
  recovery?: number; // %
  hrv?: number; // ms
  restingHr?: number; // bpm
  strain?: number; // 0–21
  calories?: number; // kcal
  sleepHours?: number;
  sleepPerformance?: number; // %
}

/** One scored WHOOP activity, used to fill in club session effort. */
export interface WhoopWorkout {
  id: string;
  start: number; // ms
  end: number; // ms
  strain: number; // 0–21
  avgHr?: number;
  maxHr?: number;
  sport?: string;
}

export interface WhoopCache {
  days: WhoopDay[]; // newest first
  workouts?: WhoopWorkout[]; // newest first
  syncedAt: number;
}

const localDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA');
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Merge cycles, recoveries and sleeps into one record per day (newest first). */
export function toDays(cycles: RawCycle[], recoveries: RawRecovery[], sleeps: RawSleep[]): WhoopDay[] {
  const recByCycle = new Map(recoveries.filter((r) => r.score_state === 'SCORED' && r.score).map((r) => [r.cycle_id, r]));
  const sleepById = new Map(sleeps.map((s) => [s.id, s]));
  const days = new Map<string, WhoopDay>();

  for (const c of cycles) {
    const date = localDate(c.start);
    if (days.has(date)) continue;
    const day: WhoopDay = { date };
    if (c.score_state === 'SCORED' && c.score) {
      day.strain = round1(c.score.strain);
      day.calories = Math.round(c.score.kilojoule / 4.184);
    }
    const rec = recByCycle.get(c.id);
    if (rec?.score) {
      day.recovery = Math.round(rec.score.recovery_score);
      day.hrv = Math.round(rec.score.hrv_rmssd_milli);
      day.restingHr = Math.round(rec.score.resting_heart_rate);
      const sleep = rec.sleep_id ? sleepById.get(rec.sleep_id) : undefined;
      if (sleep?.score) {
        const s = sleep.score.stage_summary;
        day.sleepHours = round1((s.total_in_bed_time_milli - s.total_awake_time_milli) / 3_600_000);
        if (sleep.score.sleep_performance_percentage != null) day.sleepPerformance = Math.round(sleep.score.sleep_performance_percentage);
      }
    }
    days.set(date, day);
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function toWorkouts(raw: RawWorkout[]): WhoopWorkout[] {
  return raw
    .filter((w) => w.score_state === 'SCORED' && w.score)
    .map((w) => ({
      id: w.id,
      start: Date.parse(w.start),
      end: Date.parse(w.end),
      strain: round1(w.score!.strain),
      avgHr: Math.round(w.score!.average_heart_rate),
      maxHr: Math.round(w.score!.max_heart_rate),
      sport: w.sport_name,
    }))
    .sort((a, b) => b.start - a.start);
}

/** WHOOP's own recovery bands. */
export function recoveryBand(score: number): 'green' | 'yellow' | 'red' {
  return score >= 67 ? 'green' : score >= 34 ? 'yellow' : 'red';
}

// --- Backend calls ---------------------------------------------------------------

export class WhoopNotConnected extends Error {}

async function api<T>(session: string, path: string): Promise<T> {
  const res = await fetch(`${API_URL}/whoop/${path}`, { headers: { Authorization: `Bearer ${session}` } });
  if (res.status === 401 || res.status === 409) throw new WhoopNotConnected();
  if (!res.ok) throw new Error(`WHOOP request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export async function fetchDays(session: string, limit = 14): Promise<WhoopDay[]> {
  const [cycles, recoveries, sleeps] = await Promise.all([
    api<Page<RawCycle>>(session, `v2/cycle?limit=${limit}`),
    api<Page<RawRecovery>>(session, `v2/recovery?limit=${limit}`),
    api<Page<RawSleep>>(session, `v2/activity/sleep?limit=${limit + 5}`),
  ]);
  return toDays(
    cycles.records,
    recoveries.records,
    sleeps.records.filter((s) => !s.nap),
  );
}

/** The last couple of weeks of workouts (WHOOP pages at 25). */
export async function fetchWorkouts(session: string): Promise<WhoopWorkout[]> {
  const out: RawWorkout[] = [];
  let token: string | null | undefined;
  for (let i = 0; i < 2; i++) {
    const page = await api<Page<RawWorkout>>(
      session,
      `v2/activity/workout?limit=25${token ? `&nextToken=${encodeURIComponent(token)}` : ''}`,
    );
    out.push(...page.records);
    token = page.next_token;
    if (!token) break;
  }
  return toWorkouts(out);
}

// --- Connecting ------------------------------------------------------------------

const PAIR_KEY = 'lyfe.whoopPair';

function newPairId(): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

/** Begin sign-in: remember a pairing id and return the URL to open. */
export function startConnect(): string {
  const pair = newPairId();
  try {
    localStorage.setItem(PAIR_KEY, pair);
  } catch {
    /* private mode: the claim will just need a retry */
  }
  return `${API_URL}/auth/whoop/start?pair=${pair}`;
}

export function pendingPair(): string | null {
  try {
    return localStorage.getItem(PAIR_KEY);
  } catch {
    return null;
  }
}

/** Try to collect the session token once WHOOP sign-in has finished. */
export async function claimSession(vault: Vault): Promise<boolean> {
  const pair = pendingPair();
  if (!pair) return false;
  const res = await fetch(`${API_URL}/auth/whoop/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pair }),
  });
  if (res.status !== 200) return false;
  const { session } = (await res.json()) as { session: string };
  await vault.put(WHOOP, 'session', session);
  try {
    localStorage.removeItem(PAIR_KEY);
  } catch {
    /* ignore */
  }
  return true;
}

export async function getSession(vault: Vault): Promise<string | undefined> {
  return vault.get<string>(WHOOP, 'session');
}

export async function disconnect(vault: Vault): Promise<void> {
  await vault.delete(WHOOP, 'session');
  await vault.delete(WHOOP, 'cache');
}

export async function getCache(vault: Vault): Promise<WhoopCache | undefined> {
  return vault.get<WhoopCache>(WHOOP, 'cache');
}

/** Fetch fresh data if the cache is older than `maxAgeMs`. */
export async function sync(vault: Vault, maxAgeMs = 15 * 60_000): Promise<WhoopCache | undefined> {
  const cache = await getCache(vault);
  if (cache && Date.now() - cache.syncedAt < maxAgeMs) return cache;
  const session = await getSession(vault);
  if (!session) return cache;
  const [days, workouts] = await Promise.all([
    fetchDays(session),
    // Workouts are a bonus: if they fail, keep the daily numbers and any workouts we already had.
    fetchWorkouts(session).catch((e) => {
      if (e instanceof WhoopNotConnected) throw e;
      return cache?.workouts;
    }),
  ]);
  const fresh: WhoopCache = { days, workouts, syncedAt: Date.now() };
  await vault.put(WHOOP, 'cache', fresh);
  return fresh;
}

/** Height and weight from WHOOP, used to prefill the nutrition profile. */
export async function fetchBody(vault: Vault): Promise<{ heightCm: number; weightKg: number } | null> {
  const session = await getSession(vault);
  if (!session) return null;
  const b = await api<{ height_meter: number; weight_kilogram: number }>(session, 'v2/user/measurement/body');
  return { heightCm: Math.round(b.height_meter * 100), weightKg: Math.round(b.weight_kilogram * 10) / 10 };
}
