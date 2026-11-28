// Academic model: modules, timetable, attendance and grades. Pure logic, no storage.

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  colour: string;
}

export type ClassType = 'Lecture' | 'Seminar' | 'Tutorial' | 'Lab' | 'Workshop' | 'Other';
export const CLASS_TYPES: ClassType[] = ['Lecture', 'Seminar', 'Tutorial', 'Lab', 'Workshop', 'Other'];

/** A weekly class, or a one-off when `date` is set. */
export interface Slot {
  id: string;
  courseId?: string;
  title: string;
  type: ClassType;
  /** 0 = Monday. */
  weekday: number;
  start: string; // HH:MM
  end: string; // HH:MM
  room?: string;
  /** One-off date (YYYY-MM-DD); weekly when absent. */
  date?: string;
  /** Weekly classes only run between these dates when set. */
  from?: string;
  until?: string;
}

export type Attendance = 'attended' | 'missed' | 'cancelled';

export interface Assessment {
  id: string;
  courseId: string;
  name: string;
  /** Percentage of the module mark. */
  weight: number;
  due?: string;
  mark?: number;
}

export const COLOURS = ['#8a5cc7', '#4f73d9', '#2f9e8f', '#c9842f', '#d0556b', '#6b8e23'];

export const weekdayOf = (date: string) => (new Date(`${date}T12:00:00`).getDay() + 6) % 7;

/** Classes on a given date, earliest first. */
export function classesOn(slots: Slot[], date: string): Slot[] {
  const wd = weekdayOf(date);
  return slots
    .filter((s) => (s.date ? s.date === date : s.weekday === wd && (!s.from || date >= s.from) && (!s.until || date <= s.until)))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** Attendance key: one per class per date. */
export const attendanceKey = (slotId: string, date: string) => `${date}:${slotId}`;

/** Attended share per course, ignoring cancelled classes. */
export function attendanceRate(records: Record<string, Attendance>, slots: Slot[], courseId: string): { rate: number | null; attended: number; total: number } {
  const ids = new Set(slots.filter((s) => s.courseId === courseId).map((s) => s.id));
  let attended = 0;
  let total = 0;
  for (const [k, v] of Object.entries(records)) {
    const slotId = k.slice(11);
    if (!ids.has(slotId) || v === 'cancelled') continue;
    total++;
    if (v === 'attended') attended++;
  }
  return { rate: total ? Math.round((attended / total) * 100) : null, attended, total };
}

/** Weighted mark from the assessments marked so far, and how much of the module that covers. */
export function moduleMark(assessments: Assessment[]): { mark: number | null; covered: number } {
  const marked = assessments.filter((a) => a.mark != null);
  const covered = marked.reduce((s, a) => s + a.weight, 0);
  if (!covered) return { mark: null, covered: 0 };
  return { mark: Math.round((marked.reduce((s, a) => s + a.mark! * a.weight, 0) / covered) * 10) / 10, covered };
}

/** Average mark needed on the remaining assessments to reach a target module mark. */
export function neededFor(assessments: Assessment[], target: number): number | null {
  const total = assessments.reduce((s, a) => s + a.weight, 0);
  const remaining = assessments.filter((a) => a.mark == null).reduce((s, a) => s + a.weight, 0);
  if (!remaining || !total) return null;
  const banked = assessments.filter((a) => a.mark != null).reduce((s, a) => s + a.mark! * a.weight, 0);
  return Math.round(((target * total - banked) / remaining) * 10) / 10;
}

/** Credit-weighted average of module marks so far. */
export function yearAverage(courses: Course[], assessments: Assessment[]): number | null {
  let sum = 0;
  let credits = 0;
  for (const c of courses) {
    const { mark } = moduleMark(assessments.filter((a) => a.courseId === c.id));
    if (mark == null) continue;
    sum += mark * c.credits;
    credits += c.credits;
  }
  return credits ? Math.round((sum / credits) * 10) / 10 : null;
}

/** UK undergraduate degree classification. */
export function classification(mark: number): string {
  if (mark >= 70) return 'First';
  if (mark >= 60) return '2:1';
  if (mark >= 50) return '2:2';
  if (mark >= 40) return 'Third';
  return 'Below pass';
}

const day = (d: string) => Date.parse(`${d}T12:00:00`);

/** Unmarked assessments due within `days` (overdue ones included), soonest first. */
export function upcoming(assessments: Assessment[], today: string, days = 14): (Assessment & { daysLeft: number })[] {
  return assessments
    .filter((a) => a.due && a.mark == null)
    .map((a) => ({ ...a, daysLeft: Math.round((day(a.due!) - day(today)) / 86_400_000) }))
    .filter((a) => a.daysLeft <= days && a.daysLeft >= -7)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export const dueLabel = (n: number) => (n < 0 ? `${-n} day${n === -1 ? '' : 's'} overdue` : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`);

export interface StudySettings {
  /** Foundation and first years usually only need a pass to progress; later years count to the degree. */
  stage: 'foundation' | 'degree';
  /** Progression mark for foundation stage (per module and average). */
  passMark: number;
  /** Mark you're aiming for, used for "needed on what's left". */
  target: number;
}

export const DEFAULT_SETTINGS: StudySettings = { stage: 'foundation', passMark: 40, target: 70 };

/** Plain-language standing for the year so far. */
export function standing(avg: number | null, s: StudySettings): string | null {
  if (avg == null) return null;
  if (s.stage === 'degree') return `${classification(avg)} level so far`;
  return avg >= s.passMark ? `Above the ${s.passMark}% progression mark` : `Below the ${s.passMark}% progression mark so far`;
}
