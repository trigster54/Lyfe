import type { ClassType, Slot } from './model';

/** Unfolds RFC 5545 continuation lines and splits into "NAME;PARAMS:value" lines. */
function lines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

const unescape = (v: string) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

/** Parses DTSTART-style values into a local YYYY-MM-DD and HH:MM. */
function parseDate(v: string): { date: string; time: string } | null {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00', , z] = m;
  if (z) {
    const dt = new Date(Date.UTC(+y!, +mo! - 1, +d!, +h, +mi));
    return { date: dt.toLocaleDateString('en-CA'), time: dt.toTimeString().slice(0, 5) };
  }
  return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}` };
}

function guessType(summary: string): ClassType {
  const s = summary.toLowerCase();
  if (/lecture|\blec\b/.test(s)) return 'Lecture';
  if (/seminar|\bsem\b/.test(s)) return 'Seminar';
  if (/tutorial|\btut\b/.test(s)) return 'Tutorial';
  if (/\blab\b|practical/.test(s)) return 'Lab';
  if (/workshop/.test(s)) return 'Workshop';
  return 'Other';
}

/** Course codes like CS1010, PSY201 or ECON-1001 at the start of a title. */
export const courseCode = (summary: string) => summary.match(/\b([A-Z]{2,5}-?\d{3,5}[A-Z]?)\b/)?.[1];

export interface ImportedEvent {
  title: string;
  date: string;
  start: string;
  end: string;
  room?: string;
  weekly: boolean;
  until?: string;
}

export function parseIcs(text: string): ImportedEvent[] {
  const out: ImportedEvent[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines(text)) {
    if (line === 'BEGIN:VEVENT') cur = {};
    else if (line === 'END:VEVENT' && cur) {
      const s = cur.DTSTART && parseDate(cur.DTSTART);
      const e = cur.DTEND && parseDate(cur.DTEND);
      if (s && e && cur.SUMMARY) {
        const rrule = cur.RRULE ?? '';
        const until = rrule.match(/UNTIL=(\d{8})/)?.[1];
        out.push({
          title: unescape(cur.SUMMARY),
          date: s.date,
          start: s.time,
          end: e.time,
          room: cur.LOCATION ? unescape(cur.LOCATION) || undefined : undefined,
          weekly: /FREQ=WEEKLY/.test(rrule),
          until: until ? `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` : undefined,
        });
      }
      cur = null;
    } else if (cur) {
      const i = line.indexOf(':');
      if (i > 0) cur[line.slice(0, i).split(';')[0]!.toUpperCase()] = line.slice(i + 1);
    }
  }
  return out;
}

/**
 * Turns calendar events into timetable slots. University feeds usually list each week as
 * its own event, so events with the same title, weekday and time collapse into one weekly
 * slot spanning their first to last date.
 */
export function toSlots(events: ImportedEvent[], newId: () => string): Slot[] {
  const groups = new Map<string, ImportedEvent[]>();
  for (const e of events) {
    const wd = (new Date(`${e.date}T12:00:00`).getDay() + 6) % 7;
    const key = `${e.title}|${wd}|${e.start}|${e.end}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const slots: Slot[] = [];
  for (const evs of groups.values()) {
    evs.sort((a, b) => a.date.localeCompare(b.date));
    const first = evs[0]!;
    const last = evs[evs.length - 1]!;
    const weekday = (new Date(`${first.date}T12:00:00`).getDay() + 6) % 7;
    const base = { id: newId(), title: first.title, type: guessType(first.title), weekday, start: first.start, end: first.end, room: first.room };
    if (evs.length > 1 || first.weekly) slots.push({ ...base, from: first.date, until: first.weekly ? first.until : last.date });
    else slots.push({ ...base, date: first.date });
  }
  return slots.sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
}
