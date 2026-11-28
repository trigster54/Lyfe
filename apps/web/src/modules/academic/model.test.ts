import { describe, expect, it } from 'vitest';
import { courseCode, parseIcs, toSlots } from './ics';
import { DEFAULT_SETTINGS, standing, attendanceKey, attendanceRate, classesOn, classification, moduleMark, neededFor, upcoming, yearAverage, type Assessment, type Slot } from './model';

const slot = (id: string, weekday: number, start: string, extra: Partial<Slot> = {}): Slot => ({ id, title: id, type: 'Lecture', weekday, start, end: '23:00', courseId: 'c1', ...extra });

describe('timetable', () => {
  it('finds weekly and one-off classes for a date, in time order', () => {
    const slots = [slot('b', 0, '14:00'), slot('a', 0, '09:00'), slot('c', 1, '09:00'), slot('d', 0, '10:00', { date: '2026-12-07' }), slot('e', 0, '11:00', { until: '2026-11-30' })];
    expect(classesOn(slots, '2026-11-30').map((s) => s.id)).toEqual(['a', 'e', 'b']); // Monday
    expect(classesOn(slots, '2026-12-07').map((s) => s.id)).toEqual(['a', 'd', 'b']);
  });

  it('counts attendance per course, skipping cancelled', () => {
    const slots = [slot('a', 0, '09:00'), slot('x', 0, '09:00', { courseId: 'c2' })];
    const rec = {
      [attendanceKey('a', '2026-11-23')]: 'attended',
      [attendanceKey('a', '2026-11-30')]: 'missed',
      [attendanceKey('a', '2026-12-07')]: 'cancelled',
      [attendanceKey('x', '2026-11-30')]: 'missed',
    } as const;
    expect(attendanceRate({ ...rec }, slots, 'c1')).toEqual({ rate: 50, attended: 1, total: 2 });
  });
});

describe('grades', () => {
  const a = (id: string, courseId: string, weight: number, mark?: number, due?: string): Assessment => ({ id, courseId, name: id, weight, mark, due });
  const list = [a('essay', 'c1', 40, 65), a('exam', 'c1', 60, undefined, '2026-12-05'), a('cw', 'c2', 100, 72)];

  it('weights module marks and works out what is needed', () => {
    expect(moduleMark(list.filter((x) => x.courseId === 'c1'))).toEqual({ mark: 65, covered: 40 });
    expect(neededFor(list.filter((x) => x.courseId === 'c1'), 70)).toBe(73.3);
  });

  it('averages by credits and classifies', () => {
    const courses = [
      { id: 'c1', code: 'A', name: 'A', credits: 20, colour: '' },
      { id: 'c2', code: 'B', name: 'B', credits: 40, colour: '' },
    ];
    expect(yearAverage(courses, list)).toBe(69.7);
    expect(classification(69.7)).toBe('2:1');
    expect(classification(70)).toBe('First');
  });

  it('describes standing against the foundation pass mark or degree class', () => {
    expect(standing(45, DEFAULT_SETTINGS)).toMatch(/Above the 40%/);
    expect(standing(38, { ...DEFAULT_SETTINGS, passMark: 40 })).toMatch(/Below/);
    expect(standing(65, { ...DEFAULT_SETTINGS, stage: 'degree' })).toBe('2:1 level so far');
    expect(standing(null, DEFAULT_SETTINGS)).toBeNull();
  });

  it('lists deadlines within two weeks', () => {
    expect(upcoming(list, '2026-11-28').map((x) => [x.id, x.daysLeft])).toEqual([['exam', 7]]);
  });
});

describe('calendar import', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'SUMMARY:PSY2010 Lecture',
    'DTSTART:20261005T090000',
    'DTEND:20261005T100000',
    'LOCATION:Main Building\\, LT1',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'SUMMARY:PSY2010 Lecture',
    'DTSTART:20261012T090000',
    'DTEND:20261012T100000',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'SUMMARY:PSY2020 Seminar',
    'DTSTART;TZID=Europe/London:20261007T140000',
    'DTEND;TZID=Europe/London:20261007T150000',
    'RRULE:FREQ=WEEKLY;UNTIL=20261209T235959Z',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'SUMMARY:Careers fair',
    'DTSTART:20261020T120000Z',
    'DTEND:20261020T130000Z',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  it('parses events and collapses repeats into weekly slots', () => {
    const ev = parseIcs(ics);
    expect(ev).toHaveLength(4);
    expect(ev[0]).toMatchObject({ title: 'PSY2010 Lecture', start: '09:00', room: 'Main Building, LT1' });
    let n = 0;
    const slots = toSlots(ev, () => `s${n++}`);
    expect(slots).toHaveLength(3);
    expect(slots[0]).toMatchObject({ title: 'PSY2010 Lecture', weekday: 0, from: '2026-10-05', until: '2026-10-12', type: 'Lecture' });
    expect(slots.find((s) => s.title === 'PSY2020 Seminar')).toMatchObject({ weekday: 2, until: '2026-12-09', type: 'Seminar' });
    expect(slots.find((s) => s.title === 'Careers fair')?.date).toBe('2026-10-20');
    expect(courseCode('PSY2010 Lecture')).toBe('PSY2010');
  });
});
