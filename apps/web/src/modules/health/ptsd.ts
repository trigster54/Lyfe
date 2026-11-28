import type { WhoopDay } from './whoop';

// --- Daily log ------------------------------------------------------------------

export const PTSD_LOG = 'health.ptsd';
export const PCL5 = 'health.pcl5';
export const SAFETY_PLAN = 'health.safetyplan';

export interface PtsdDay {
  /** Overall how hard today was, 0 (fine) to 10 (worst). */
  intensity: number;
  symptoms: string[];
  triggers: string[];
  /** Present if there were nightmares last night. */
  nightmare?: { intensity: number; note?: string }; // 1–5
  coping: string[];
  note?: string;
}

export const SYMPTOMS = [
  'Intrusive memories',
  'Flashbacks',
  'Avoidance',
  'On edge',
  'Jumpy',
  'Irritable or angry',
  'Numb or cut off',
  'Low mood',
  'Guilt or shame',
  'Dissociation',
  'Poor concentration',
  'Panic',
];

export const COMMON_TRIGGERS = ['Loud noise', 'Crowds', 'News or social media', 'Smell', 'Conversation', 'Anniversary', 'Tiredness', 'Alcohol', 'Conflict'];

export const COPING = ['Breathing', 'Grounding', 'Walk', 'Exercise', 'Talked to someone', 'Music', 'Journalling', 'Rest', 'Medication as prescribed'];

// --- PCL-5 weekly self-check -------------------------------------------------------
// PTSD Checklist for DSM-5 (Weathers et al., 2013, National Center for PTSD), public domain.

export const PCL5_SCALE = ['Not at all', 'A little bit', 'Moderately', 'Quite a bit', 'Extremely'];

export const PCL5_ITEMS = [
  'Repeated, disturbing, and unwanted memories of the stressful experience?',
  'Repeated, disturbing dreams of the stressful experience?',
  'Suddenly feeling or acting as if the stressful experience were actually happening again (as if you were actually back there reliving it)?',
  'Feeling very upset when something reminded you of the stressful experience?',
  'Having strong physical reactions when something reminded you of the stressful experience (for example, heart pounding, trouble breathing, sweating)?',
  'Avoiding memories, thoughts, or feelings related to the stressful experience?',
  'Avoiding external reminders of the stressful experience (for example, people, places, conversations, activities, objects, or situations)?',
  'Trouble remembering important parts of the stressful experience?',
  'Having strong negative beliefs about yourself, other people, or the world (for example, having thoughts such as: I am bad, there is something seriously wrong with me, no one can be trusted, the world is completely dangerous)?',
  'Blaming yourself or someone else for the stressful experience or what happened after it?',
  'Having strong negative feelings such as fear, horror, anger, guilt, or shame?',
  'Loss of interest in activities that you used to enjoy?',
  'Feeling distant or cut off from other people?',
  'Trouble experiencing positive feelings (for example, being unable to feel happiness or have loving feelings for people close to you)?',
  'Irritable behavior, angry outbursts, or acting aggressively?',
  'Taking too many risks or doing things that could cause you harm?',
  'Being "superalert" or watchful or on guard?',
  'Feeling jumpy or easily startled?',
  'Having difficulty concentrating?',
  'Trouble falling or staying asleep?',
];

/** DSM-5 symptom clusters by item index. */
export const PCL5_CLUSTERS = [
  { id: 'B', label: 'Re-experiencing', items: [0, 1, 2, 3, 4] },
  { id: 'C', label: 'Avoidance', items: [5, 6] },
  { id: 'D', label: 'Mood and thinking', items: [7, 8, 9, 10, 11, 12, 13] },
  { id: 'E', label: 'Arousal and reactivity', items: [14, 15, 16, 17, 18, 19] },
] as const;

export interface Pcl5Result {
  date: string;
  answers: number[]; // 20 × 0–4
  total: number;
}

export function scorePcl5(answers: number[]): { total: number; clusters: Record<string, number> } {
  if (answers.length !== 20 || answers.some((a) => !Number.isInteger(a) || a < 0 || a > 4)) throw new Error('PCL-5 needs 20 answers from 0 to 4');
  const total = answers.reduce((s, a) => s + a, 0);
  const clusters = Object.fromEntries(PCL5_CLUSTERS.map((c) => [c.id, (c.items as readonly number[]).reduce((s, i) => s + (answers[i] ?? 0), 0)]));
  return { total, clusters };
}

/** Plain-language reading of a score and of the change since last time. */
export function describePcl5(total: number, previous?: number): string {
  const level =
    total >= 31
      ? 'This is at or above the usual threshold of 31 to 33, where clinicians would look more closely.'
      : total >= 20
        ? 'Symptoms are there but below the usual threshold of 31 to 33.'
        : 'This is in the lower range.';
  if (previous == null) return level;
  const d = total - previous;
  const change =
    d <= -10 ? `Down ${-d} points since last time, a meaningful improvement.` : d >= 10 ? `Up ${d} points since last time, a meaningful rise worth mentioning to someone you trust or your GP.` : `Within ${Math.abs(d)} points of last time, so broadly steady.`;
  return `${level} ${change}`;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

export const pcl5Due = (last: string | undefined, today: string) => !last || daysBetween(last, today) >= 7;

// --- Patterns ---------------------------------------------------------------------

export interface DayEntry {
  date: string;
  log: PtsdDay;
}

/** Most frequent triggers, highest first. */
export function topTriggers(entries: DayEntry[], n = 3): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of entries) for (const t of e.log.triggers) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/**
 * Compares WHOOP sleep and recovery on harder vs easier days, and after nightmares.
 * Needs at least 3 days in each group so a single bad night doesn't drive it.
 */
export function insights(entries: DayEntry[], whoop: WhoopDay[]): string[] {
  const byDate = new Map(whoop.map((d) => [d.date, d]));
  const joined = entries.map((e) => ({ ...e, w: byDate.get(e.date) })).filter((e) => e.w);
  const out: string[] = [];

  const compare = (a: typeof joined, b: typeof joined, key: 'sleepHours' | 'recovery' | 'hrv') => {
    const xa = a.map((e) => e.w![key]).filter((x): x is number => x != null);
    const xb = b.map((e) => e.w![key]).filter((x): x is number => x != null);
    return xa.length >= 3 && xb.length >= 3 ? { a: avg(xa), b: avg(xb) } : null;
  };

  const hard = joined.filter((e) => e.log.intensity >= 6);
  const easy = joined.filter((e) => e.log.intensity <= 3);
  const rec = compare(hard, easy, 'recovery');
  if (rec && Math.abs(rec.a - rec.b) >= 5)
    out.push(`On harder days your recovery averaged ${Math.round(rec.a)}%, against ${Math.round(rec.b)}% on easier days.`);
  const sl = compare(hard, easy, 'sleepHours');
  if (sl && Math.abs(sl.a - sl.b) >= 0.4)
    out.push(`You slept ${sl.a.toFixed(1)} h before harder days and ${sl.b.toFixed(1)} h before easier ones.`);

  const nm = joined.filter((e) => e.log.nightmare);
  const calm = joined.filter((e) => !e.log.nightmare);
  const hrv = compare(nm, calm, 'hrv');
  if (hrv && Math.abs(hrv.a - hrv.b) >= 3)
    out.push(`HRV was ${Math.round(hrv.a)} ms after nights with nightmares, against ${Math.round(hrv.b)} ms on other nights.`);
  return out;
}

// --- Crisis / safety plan ---------------------------------------------------------

export interface Contact {
  name: string;
  phone: string;
}

export interface SafetyPlan {
  warningSigns: string[];
  coping: string[];
  places: string[];
  people: Contact[];
  professionals: Contact[];
  safeEnvironment: string[];
  reasons: string[];
}

export const EMPTY_PLAN: SafetyPlan = { warningSigns: [], coping: [], places: [], people: [], professionals: [], safeEnvironment: [], reasons: [] };

/** UK support lines, shown on the public help page too. */
export const SUPPORT_LINES = [
  { name: 'Samaritans', detail: 'Any time, day or night. Free.', tel: '116123', display: '116 123' },
  { name: 'NHS 111, option 2', detail: 'Urgent mental health help, England.', tel: '111', display: '111' },
  { name: 'Shout', detail: 'Text SHOUT, any time. Free.', sms: '85258', display: '85258' },
  { name: 'Emergency', detail: 'If you are in danger or can’t keep yourself safe.', tel: '999', display: '999' },
] as const;
