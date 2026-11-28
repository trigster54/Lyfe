import { useCallback, useEffect, useState } from 'react';
import { useVault } from '../../core/session';
import { DEFAULT_SETTINGS, type Assessment, type Attendance, type Course, type Slot, type StudySettings } from './model';

const COURSES = 'academic.courses';
const SLOTS = 'academic.slots';
const ASSESSMENTS = 'academic.assessments';
const ATTENDANCE = 'academic.attendance';
const SETTINGS = 'academic.settings';

export function useAcademic() {
  const vault = useVault();
  const [loaded, setLoaded] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [attendance, setAttendance] = useState<Record<string, Attendance>>({});
  const [settings, setSettings] = useState<StudySettings>(DEFAULT_SETTINGS);

  const reload = useCallback(async () => {
    const [c, s, a, att, st] = await Promise.all([
      vault.list<Course>(COURSES),
      vault.list<Slot>(SLOTS),
      vault.list<Assessment>(ASSESSMENTS),
      vault.get<Record<string, Attendance>>(ATTENDANCE, 'all'),
      vault.get<StudySettings>(SETTINGS, 'me'),
    ]);
    setCourses(c.map((r) => r.value).sort((x, y) => x.code.localeCompare(y.code)));
    setSlots(s.map((r) => r.value));
    setAssessments(a.map((r) => r.value).sort((x, y) => (x.due ?? '9999').localeCompare(y.due ?? '9999')));
    setAttendance(att ?? {});
    setSettings({ ...DEFAULT_SETTINGS, ...st });
    setLoaded(true);
  }, [vault]);

  useEffect(() => {
    reload();
  }, [reload]);

  const after = <T,>(fn: () => Promise<T>) => async () => {
    await fn();
    await reload();
  };

  return {
    loaded,
    courses,
    slots,
    assessments,
    attendance,
    settings,
    saveCourse: (c: Course) => after(() => vault.put(COURSES, c.id, c))(),
    deleteCourse: (c: Course) =>
      after(async () => {
        await vault.delete(COURSES, c.id);
        for (const a of assessments.filter((x) => x.courseId === c.id)) await vault.delete(ASSESSMENTS, a.id);
        for (const s of slots.filter((x) => x.courseId === c.id)) await vault.put(SLOTS, s.id, { ...s, courseId: undefined });
      })(),
    saveSlots: (list: Slot[]) => after(async () => Promise.all(list.map((s) => vault.put(SLOTS, s.id, s))))(),
    deleteSlot: (s: Slot) => after(() => vault.delete(SLOTS, s.id))(),
    saveAssessment: (a: Assessment) => after(() => vault.put(ASSESSMENTS, a.id, a))(),
    deleteAssessment: (a: Assessment) => after(() => vault.delete(ASSESSMENTS, a.id))(),
    setAttendance: async (key: string, v: Attendance | null) => {
      const next = { ...attendance };
      if (v) next[key] = v;
      else delete next[key];
      setAttendance(next);
      await vault.put(ATTENDANCE, 'all', next);
    },
    saveSettings: (s: StudySettings) => after(() => vault.put(SETTINGS, 'me', s))(),
  };
}

export type AcademicStore = ReturnType<typeof useAcademic>;
