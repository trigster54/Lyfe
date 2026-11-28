// Daily calorie and macro targets. The energy target follows what WHOOP says
// you actually burn (its daily calories are total expenditure), averaged over
// recent completed days, then adjusted for your goal.

import type { WhoopDay } from '../health/whoop';

export type Goal = 'cut' | 'recomp' | 'maintain' | 'bulk';

export interface Profile {
  sex: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  /** Allergies or dietary needs, free text. */
  notes?: string;
}

export interface Targets {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
  /** Maintenance burn the target is based on. */
  burn: number;
  basis: 'whoop' | 'estimate';
  /** Number of WHOOP days averaged (when basis is whoop). */
  days: number;
  /** What WHOOP says you've burned so far today, if it has today's cycle. */
  burnedSoFar?: number;
  /** Expected burn by the end of today: the higher of your average and today's pace. The target is set from this. */
  projected: number;
}

export const GOAL_ADJUST: Record<Goal, number> = { cut: -0.15, recomp: -0.1, maintain: 0, bulk: 0.1 };
const PROTEIN_PER_KG: Record<Goal, number> = { cut: 2.2, recomp: 2.2, maintain: 1.8, bulk: 1.8 };
const FAT_PER_KG = 0.8;

/** Mifflin-St Jeor BMR × a light-activity factor, used until WHOOP has enough days. */
export function estimateBurn(p: Profile): number {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  return Math.round(bmr * 1.45);
}

/** Average WHOOP daily calories over up to 7 completed days (today's cycle is still running). */
export function whoopBurn(days: WhoopDay[], today: string): { burn: number; days: number } | null {
  const done = days.filter((d) => d.date < today && d.calories != null && d.calories > 800).slice(0, 7);
  if (done.length < 3) return null;
  return { burn: Math.round(done.reduce((s, d) => s + d.calories!, 0) / done.length), days: done.length };
}

const round10 = (n: number) => Math.round(n / 10) * 10;

/** Resting burn (Mifflin-St Jeor BMR) per hour, used to project the rest of today. */
export const restingPerHour = (p: Profile) => (10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161)) / 24;

/**
 * Daily targets. On a big training day WHOOP's burn so far can already be heading past your average, so
 * the target follows whichever is higher: your average, or today's burn plus resting burn for the hours left.
 * The goal adjustment is then applied to that, so a cut or recomp stays a real deficit against what you burn.
 */
export function computeTargets(
  p: Profile,
  days: WhoopDay[],
  today: string,
  hour = new Date().getHours() + new Date().getMinutes() / 60,
): Targets {
  const w = whoopBurn(days, today);
  const burn = w?.burn ?? estimateBurn(p);
  const now = days.find((d) => d.date === today)?.calories;
  const burnedSoFar = now != null && now > 0 ? now : undefined;
  const projected = Math.round(Math.max(burn, burnedSoFar != null ? burnedSoFar + Math.max(0, 24 - hour) * restingPerHour(p) : 0));
  const kcal = round10(projected * (1 + GOAL_ADJUST[p.goal]));
  const protein = Math.round(p.weightKg * PROTEIN_PER_KG[p.goal]);
  const fat = Math.round(p.weightKg * FAT_PER_KG);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, burn, basis: w ? 'whoop' : 'estimate', days: w?.days ?? 0, burnedSoFar, projected };
}

export interface Totals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Short, practical nudges for today. */
export function suggestions(t: Targets, eaten: Totals, today?: WhoopDay, hour = new Date().getHours()): string[] {
  const out: string[] = [];
  const left = t.kcal - eaten.kcal;
  const proteinLeft = t.protein - eaten.protein;
  if (today?.recovery != null && today.recovery < 34)
    out.push('Recovery is low today: favour easy-to-digest carbs, plenty of water, and keep training light.');
  else if (today?.recovery != null && today.recovery >= 67 && hour < 14)
    out.push('Recovery is high: a good day for a harder session, so fuel with carbs before training.');
  if (today?.strain != null && today.strain >= 14) out.push(`Strain is ${today.strain} already: top up carbs and protein after training.`);
  if (proteinLeft > 40 && hour >= 15)
    out.push(`About ${Math.round(proteinLeft)} g protein to go: think chicken, Greek yogurt, eggs or tofu.`);
  if (left < -150) out.push(`You're about ${Math.abs(Math.round(left))} kcal over target today.`);
  else if (left > 700 && hour >= 20) out.push(`Still ${Math.round(left)} kcal under target: a proper evening meal will help recovery.`);
  return out;
}

export interface Balance {
  /** Eaten minus burned so far (negative = in deficit right now). Null without WHOOP's live burn. */
  now: number | null;
  /** Eaten minus expected end-of-day burn. */
  endOfDay: number;
  /** The deficit your goal aims for today (positive number of kcal). */
  planned: number;
  state: 'deficit' | 'on-track' | 'surplus';
}

/** Where today's energy balance stands against what WHOOP says you burn. */
export function balance(t: Targets, eaten: Totals): Balance {
  const endOfDay = Math.round(eaten.kcal - t.projected);
  const planned = Math.max(0, t.projected - t.kcal);
  const state = endOfDay >= 0 ? 'surplus' : -endOfDay >= planned ? 'deficit' : 'on-track';
  return { now: t.burnedSoFar != null ? Math.round(eaten.kcal - t.burnedSoFar) : null, endOfDay, planned, state };
}
