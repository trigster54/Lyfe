import { Tabs } from '../../ui/Tabs';
import { useRef, useState } from 'react';
import { CalendarDays, GraduationCap, Plus, Trash2, Upload } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { LyfeModule } from '../../core/modules';
import { todayId } from '../../lib/date';
import { Card, PageHeader } from '../../ui/Card';
import { addDays } from '../nutrition/pantry';
import { courseCode, parseIcs, toSlots } from './ics';
import {
  CLASS_TYPES,
  COLOURS,
  attendanceKey,
  attendanceRate,
  classesOn,
  dueLabel,
  moduleMark,
  neededFor,
  standing,
  upcoming,
  yearAverage,
  type Assessment,
  type Attendance,
  type Course,
  type Slot,
} from './model';
import { useAcademic, type AcademicStore } from './store';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const field = 'rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-sm outline-none focus:border-study';
const primary = 'rounded-xl bg-study py-2.5 font-semibold text-white disabled:opacity-50';
const newId = () => crypto.randomUUID();

const courseOf = (st: AcademicStore, id?: string) => st.courses.find((c) => c.id === id);

// --- Today ---------------------------------------------------------------------------

function ClassRow({ st, slot, date }: { st: AcademicStore; slot: Slot; date: string }) {
  const c = courseOf(st, slot.courseId);
  const key = attendanceKey(slot.id, date);
  const v = st.attendance[key];
  const now = new Date().toTimeString().slice(0, 5);
  const started = date < todayId() || slot.start <= now;
  const btn = (on: boolean) =>
    `rounded-full border px-2.5 py-0.5 text-xs ${on ? 'border-study bg-study/20 font-semibold' : 'border-line text-ink-2'}`;
  const mark = (a: Attendance) => st.setAttendance(key, v === a ? null : a);
  return (
    <li className="flex gap-3 py-2">
      <span className="mt-1 h-10 w-1 shrink-0 rounded-full" style={{ background: c?.colour ?? 'var(--line)' }} />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2 text-sm">
          <span className="truncate font-medium">{c ? `${c.code} ${slot.type}` : slot.title}</span>
          <span className="shrink-0 text-xs text-ink-2">
            {slot.start}–{slot.end}
          </span>
        </div>
        <div className="truncate text-xs text-ink-2">{[c?.name, slot.room].filter(Boolean).join(' · ')}</div>
        {started && (
          <div className="mt-1.5 flex gap-1.5">
            <button className={btn(v === 'attended')} onClick={() => mark('attended')}>
              Attended
            </button>
            <button className={btn(v === 'missed')} onClick={() => mark('missed')}>
              Missed
            </button>
            <button className={btn(v === 'cancelled')} onClick={() => mark('cancelled')}>
              Cancelled
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function Deadlines({ st, limit }: { st: AcademicStore; limit?: number }) {
  const list = upcoming(st.assessments, todayId()).slice(0, limit);
  if (!list.length) return null;
  return (
    <Card title="Deadlines and exams" tint="var(--study)">
      <ul className="space-y-1.5 text-sm">
        {list.map((a) => (
          <li key={a.id} className="flex justify-between gap-2">
            <span className="truncate">
              <b>{courseOf(st, a.courseId)?.code}</b> {a.name}
            </span>
            <span className={`shrink-0 text-xs ${a.daysLeft <= 2 ? 'font-semibold text-danger' : 'text-ink-2'}`}>
              {dueLabel(a.daysLeft)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function TodayTab({ st }: { st: AcademicStore }) {
  const today = todayId();
  const tomorrow = addDays(today, 1);
  const classes = classesOn(st.slots, today);
  const next = classesOn(st.slots, tomorrow);
  const yesterday = addDays(today, -1);
  const unmarked = classesOn(st.slots, yesterday).filter((s) => !st.attendance[attendanceKey(s.id, yesterday)]);
  return (
    <div className="space-y-4">
      {!st.slots.length && (
        <Card title="Get started" tint="var(--study)">
          <p className="text-sm text-ink-2">
            Add your modules first, then your weekly classes in Timetable. It takes a few minutes with myLboro open alongside.
          </p>
        </Card>
      )}
      <Card title={classes.length ? 'Today' : 'No classes today'} tint="var(--study)">
        {classes.length ? (
          <ul className="divide-y divide-line">
            {classes.map((s) => (
              <ClassRow key={s.id} st={st} slot={s} date={today} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">{next.length ? `Tomorrow starts at ${next[0]!.start}.` : 'Nothing tomorrow either.'}</p>
        )}
      </Card>
      {unmarked.length > 0 && (
        <Card title="Yesterday: did you go?">
          <ul className="divide-y divide-line">
            {unmarked.map((s) => (
              <ClassRow key={s.id} st={st} slot={s} date={yesterday} />
            ))}
          </ul>
        </Card>
      )}
      <Deadlines st={st} />
    </div>
  );
}

// --- Timetable -------------------------------------------------------------------------

function SlotForm({ st, onDone }: { st: AcademicStore; onDone: () => void }) {
  const [s, setS] = useState<Slot>({
    id: newId(),
    courseId: st.courses[0]?.id,
    title: '',
    type: 'Lecture',
    weekday: 0,
    start: '09:00',
    end: '10:00',
  });
  const set = (p: Partial<Slot>) => setS({ ...s, ...p });
  return (
    <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Module"
          className={field}
          value={s.courseId ?? ''}
          onChange={(e) => set({ courseId: e.target.value || undefined })}
        >
          <option value="">No module</option>
          {st.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}
            </option>
          ))}
        </select>
        <select aria-label="Class type" className={field} value={s.type} onChange={(e) => set({ type: e.target.value as Slot['type'] })}>
          {CLASS_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Day" className={field} value={s.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>
          {WEEKDAYS.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
        <input
          aria-label="Room"
          className={field}
          placeholder="Room"
          value={s.room ?? ''}
          onChange={(e) => set({ room: e.target.value || undefined })}
        />
        <input aria-label="Start" type="time" className={field} value={s.start} onChange={(e) => set({ start: e.target.value })} />
        <input aria-label="End" type="time" className={field} value={s.end} onChange={(e) => set({ end: e.target.value })} />
      </div>
      {!s.courseId && (
        <input
          aria-label="Title"
          className={`${field} w-full`}
          placeholder="Title"
          value={s.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      )}
      <div className="flex gap-2">
        <button onClick={onDone} className="flex-1 rounded-xl border border-line py-2">
          Cancel
        </button>
        <button
          disabled={!s.courseId && !s.title.trim()}
          onClick={async () => {
            const c = courseOf(st, s.courseId);
            await st.saveSlots([{ ...s, title: s.title.trim() || `${c?.code} ${s.type}` }]);
            onDone();
          }}
          className={`flex-[2] ${primary}`}
        >
          Add class
        </button>
      </div>
    </div>
  );
}

function ImportIcs({ st }: { st: AcademicStore }) {
  const [msg, setMsg] = useState('');
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line py-2.5 text-sm text-ink-2">
      <Upload className="size-4" /> {msg || 'Import a calendar file (.ics)'}
      <input
        type="file"
        accept=".ics,text/calendar"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const slots = toSlots(parseIcs(await f.text()), newId);
          // Link to modules by course code where they match.
          const linked = slots.map((s) => {
            const code = courseCode(s.title);
            const c = code && st.courses.find((x) => x.code.replace(/\W/g, '').toUpperCase() === code.replace(/\W/g, '').toUpperCase());
            return c ? { ...s, courseId: c.id } : s;
          });
          await st.saveSlots(linked);
          setMsg(slots.length ? `Imported ${slots.length} classes` : 'No events found in that file');
          e.target.value = '';
        }}
      />
    </label>
  );
}

function TimetableTab({ st }: { st: AcademicStore }) {
  const [adding, setAdding] = useState(false);
  const days = WEEKDAYS.map((d, i) => ({
    d,
    slots: st.slots.filter((s) => !s.date && s.weekday === i).sort((a, b) => a.start.localeCompare(b.start)),
  }));
  const oneOffs = st.slots.filter((s) => s.date && s.date >= todayId()).sort((a, b) => a.date!.localeCompare(b.date!));
  return (
    <div className="space-y-4">
      {adding ? (
        <SlotForm st={st} onDone={() => setAdding(false)} />
      ) : (
        <button onClick={() => setAdding(true)} className={`flex w-full items-center justify-center gap-2 ${primary}`}>
          <Plus className="size-4" /> Add a weekly class
        </button>
      )}
      {days
        .filter((x) => x.slots.length)
        .map(({ d, slots }) => (
          <Card key={d} title={d}>
            <ul className="divide-y divide-line">
              {slots.map((s) => {
                const c = courseOf(st, s.courseId);
                return (
                  <li key={s.id} className="flex items-center gap-2 py-1.5 text-sm">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: c?.colour ?? 'var(--line)' }} />
                    <span className="w-24 shrink-0 text-xs text-ink-2">
                      {s.start}–{s.end}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {c ? `${c.code} ${s.type}` : s.title}
                      {s.room && <span className="text-ink-2"> · {s.room}</span>}
                    </span>
                    <button aria-label={`Delete ${s.title}`} onClick={() => st.deleteSlot(s)} className="p-1 text-ink-2">
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      {oneOffs.length > 0 && (
        <Card title="One-off events">
          <ul className="space-y-1 text-sm">
            {oneOffs.slice(0, 10).map((s) => (
              <li key={s.id} className="flex justify-between">
                <span>{s.title}</span>
                <span className="text-xs text-ink-2">
                  {new Date(`${s.date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} {s.start}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <ImportIcs st={st} />
      <p className="text-center text-xs text-ink-2">
        If Loughborough's web timetable offers a calendar download or subscription, save the .ics file and import it here. Weekly repeats
        are grouped automatically.
      </p>
    </div>
  );
}

// --- Modules and grades ---------------------------------------------------------------------

function CourseForm({ st, initial, onDone }: { st: AcademicStore; initial?: Course; onDone: () => void }) {
  const [c, setC] = useState<Course>(
    initial ?? { id: newId(), code: '', name: '', credits: 20, colour: COLOURS[st.courses.length % COLOURS.length]! },
  );
  return (
    <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <div className="grid grid-cols-3 gap-2">
        <input
          aria-label="Module code"
          className={field}
          placeholder="Code"
          value={c.code}
          onChange={(e) => setC({ ...c, code: e.target.value.toUpperCase() })}
        />
        <input
          aria-label="Module name"
          className={`${field} col-span-2`}
          placeholder="Module name"
          value={c.name}
          onChange={(e) => setC({ ...c, name: e.target.value })}
        />
      </div>
      <label className="flex items-center gap-2">
        Credits
        <input
          aria-label="Credits"
          inputMode="numeric"
          className={`${field} w-20`}
          value={c.credits}
          onChange={(e) => setC({ ...c, credits: Number(e.target.value) || 0 })}
        />
        <span className="ml-auto flex gap-1">
          {COLOURS.map((col) => (
            <button
              key={col}
              aria-label={`Colour ${col}`}
              onClick={() => setC({ ...c, colour: col })}
              className={`size-5 rounded-full ${c.colour === col ? 'ring-2 ring-ink' : ''}`}
              style={{ background: col }}
            />
          ))}
        </span>
      </label>
      <div className="flex gap-2">
        <button onClick={onDone} className="flex-1 rounded-xl border border-line py-2">
          Cancel
        </button>
        <button
          disabled={!c.code.trim() || !c.name.trim()}
          onClick={async () => {
            await st.saveCourse({ ...c, code: c.code.trim(), name: c.name.trim() });
            onDone();
          }}
          className={`flex-[2] ${primary}`}
        >
          Save module
        </button>
      </div>
    </div>
  );
}

function AssessmentRow({ st, a }: { st: AcademicStore; a: Assessment }) {
  return (
    <li className="flex items-center gap-2 py-1.5 text-sm">
      <div className="min-w-0 flex-1">
        <div className="truncate">{a.name}</div>
        <div className="text-xs text-ink-2">
          {a.weight}%{a.due && ` · ${new Date(`${a.due}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
        </div>
      </div>
      <input
        aria-label={`${a.name} mark`}
        inputMode="decimal"
        placeholder="Mark"
        className={`${field} w-16 text-center`}
        defaultValue={a.mark ?? ''}
        onBlur={(e) => {
          const v = e.target.value.trim();
          const mark = v === '' ? undefined : Math.max(0, Math.min(100, Number(v)));
          if (mark !== a.mark && (mark === undefined || !Number.isNaN(mark))) st.saveAssessment({ ...a, mark });
        }}
      />
      <button aria-label={`Delete ${a.name}`} onClick={() => st.deleteAssessment(a)} className="p-1 text-ink-2">
        <Trash2 className="size-3.5" />
      </button>
    </li>
  );
}

function AddAssessment({ st, course }: { st: AcademicStore; course: Course }) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState({ name: '', weight: '', due: '' });
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-1 text-xs text-study">
        + Add coursework or exam
      </button>
    );
  return (
    <div className="mt-2 space-y-2 text-sm">
      <input
        aria-label="Assessment name"
        className={`${field} w-full`}
        placeholder="e.g. Lab report 1, January exam"
        value={a.name}
        onChange={(e) => setA({ ...a, name: e.target.value })}
      />
      <div className="flex gap-2">
        <input
          aria-label="Weight"
          inputMode="decimal"
          className={`${field} w-24`}
          placeholder="Weight %"
          value={a.weight}
          onChange={(e) => setA({ ...a, weight: e.target.value })}
        />
        <input
          aria-label="Due date"
          type="date"
          className={`${field} flex-1`}
          value={a.due}
          onChange={(e) => setA({ ...a, due: e.target.value })}
        />
      </div>
      <div className="flex gap-2">
        <button onClick={() => setOpen(false)} className="flex-1 rounded-xl border border-line py-2">
          Cancel
        </button>
        <button
          disabled={!a.name.trim() || !(Number(a.weight) > 0)}
          onClick={async () => {
            await st.saveAssessment({
              id: newId(),
              courseId: course.id,
              name: a.name.trim(),
              weight: Number(a.weight),
              due: a.due || undefined,
            });
            setA({ name: '', weight: '', due: '' });
            setOpen(false);
          }}
          className={`flex-[2] ${primary}`}
        >
          Add
        </button>
      </div>
    </div>
  );
}

function CourseCard({ st, c }: { st: AcademicStore; c: Course }) {
  const [editing, setEditing] = useState(false);
  const list = st.assessments.filter((a) => a.courseId === c.id);
  const totalWeight = list.reduce((s, a) => s + a.weight, 0);
  const { mark, covered } = moduleMark(list);
  const att = attendanceRate(st.attendance, st.slots, c.id);
  const target = st.settings.stage === 'foundation' ? Math.max(st.settings.passMark, st.settings.target) : st.settings.target;
  const need = neededFor(list, target);
  if (editing) return <CourseForm st={st} initial={c} onDone={() => setEditing(false)} />;
  return (
    <Card
      title={`${c.code} · ${c.credits} credits`}
      tint={c.colour}
      action={
        <button onClick={() => setEditing(true)} className="text-xs text-ink-2 underline">
          Edit
        </button>
      }
    >
      <div className="mb-2 font-semibold">{c.name}</div>
      <div className="mb-2 grid grid-cols-2 gap-2 text-center text-sm">
        <div className="rounded-xl bg-surface-2 py-2">
          <div className="text-xl font-bold">{mark ?? '–'}</div>
          <div className="text-xs text-ink-2">{mark == null ? 'No marks yet' : `Mark from ${covered}% so far`}</div>
        </div>
        <div className="rounded-xl bg-surface-2 py-2">
          <div className="text-xl font-bold">{att.rate == null ? '–' : `${att.rate}%`}</div>
          <div className="text-xs text-ink-2">Attendance{att.total ? ` (${att.attended}/${att.total})` : ''}</div>
        </div>
      </div>
      {need != null && covered > 0 && (
        <p className="mb-2 text-xs text-ink-2">
          {need <= 0
            ? `You've already banked ${target}% overall.`
            : need > 100
              ? `${target}% is out of reach now, but every mark still counts.`
              : `Average ${need}% on what's left to finish on ${target}%.`}
        </p>
      )}
      {totalWeight > 0 && totalWeight !== 100 && <p className="mb-2 text-xs text-danger">Weights add up to {totalWeight}%, not 100%.</p>}
      <ul className="divide-y divide-line">
        {list.map((a) => (
          <AssessmentRow key={a.id} st={st} a={a} />
        ))}
      </ul>
      <AddAssessment st={st} course={c} />
    </Card>
  );
}

function ModulesTab({ st }: { st: AcademicStore }) {
  const [adding, setAdding] = useState(false);
  const avg = yearAverage(st.courses, st.assessments);
  const s = st.settings;
  return (
    <div className="space-y-4">
      <Card title="This year" tint="var(--study)">
        <div className="flex items-center gap-4">
          <div className="text-3xl font-bold">{avg == null ? '–' : `${avg}%`}</div>
          <div className="text-sm">
            <div>{standing(avg, s) ?? 'Add marks as they come back to see your average.'}</div>
            <div className="text-xs text-ink-2">Credit-weighted across modules with marks</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs">
          <select
            aria-label="Stage"
            className={field}
            value={s.stage}
            onChange={(e) => st.saveSettings({ ...s, stage: e.target.value as typeof s.stage })}
          >
            <option value="foundation">Foundation year</option>
            <option value="degree">Counts to degree</option>
          </select>
          {s.stage === 'foundation' && (
            <label className="flex items-center gap-1">
              Pass mark
              <input
                aria-label="Pass mark"
                inputMode="numeric"
                className={`${field} w-14`}
                defaultValue={s.passMark}
                onBlur={(e) => st.saveSettings({ ...s, passMark: Number(e.target.value) || 40 })}
              />
              %
            </label>
          )}
          <label className="flex items-center gap-1">
            Aim
            <input
              aria-label="Target mark"
              inputMode="numeric"
              className={`${field} w-14`}
              defaultValue={s.target}
              onBlur={(e) => st.saveSettings({ ...s, target: Number(e.target.value) || 70 })}
            />
            %
          </label>
        </div>
        {s.stage === 'foundation' && (
          <p className="mt-2 text-xs text-ink-2">
            Check your programme handbook for the exact mark you need to progress to Mechanical Engineering, and set it above.
          </p>
        )}
      </Card>
      {st.courses.map((c) => (
        <CourseCard key={c.id} st={st} c={c} />
      ))}
      {adding ? (
        <CourseForm st={st} onDone={() => setAdding(false)} />
      ) : (
        <button onClick={() => setAdding(true)} className={`flex w-full items-center justify-center gap-2 ${primary}`}>
          <Plus className="size-4" /> Add a module
        </button>
      )}
    </div>
  );
}

// --- Screen and card ---------------------------------------------------------------------

const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'modules', label: 'Modules' },
] as const;

function AcademicScreen() {
  const st = useAcademic();
  const [params, setParams] = useSearchParams();
  // Open on Modules the first time (nothing set up yet), and stay there while adding them.
  const first = useRef<'today' | 'modules'>(undefined);
  if (st.loaded && !first.current) first.current = st.courses.length ? 'today' : 'modules';
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? first.current ?? 'today';
  return (
    <>
      <PageHeader title="Academic" subtitle="Lectures, deadlines and grades" />
      <Tabs tabs={TABS} value={tab} onChange={(id) => setParams({ tab: id }, { replace: true })} />
      {!st.loaded ? (
        <p className="text-sm text-ink-2">Loading…</p>
      ) : tab === 'today' ? (
        <TodayTab st={st} />
      ) : tab === 'timetable' ? (
        <TimetableTab st={st} />
      ) : (
        <ModulesTab st={st} />
      )}
    </>
  );
}

function AcademicCard() {
  const st = useAcademic();
  if (!st.loaded) return null;
  const today = todayId();
  const classes = classesOn(st.slots, today);
  const now = new Date().toTimeString().slice(0, 5);
  const next = classes.find((s) => s.end > now);
  const due = upcoming(st.assessments, today, 7);
  return (
    <Card title="Academic" tint="var(--study)">
      <Link to="/academic" className="block space-y-1 text-sm">
        {!st.slots.length ? (
          <span className="text-ink-2">Add your modules and timetable in Study.</span>
        ) : next ? (
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-study" />
            <span>
              {next.start <= now ? 'Now' : `Next at ${next.start}`}: <b>{courseOf(st, next.courseId)?.code ?? next.title}</b>{' '}
              {next.type.toLowerCase()}
              {next.room && <span className="text-ink-2"> · {next.room}</span>}
            </span>
          </div>
        ) : (
          <span className="text-ink-2">{classes.length ? 'Classes done for today.' : 'No classes today.'}</span>
        )}
        {due.slice(0, 2).map((a) => (
          <div key={a.id} className="flex justify-between gap-2">
            <span className="truncate">
              <b>{courseOf(st, a.courseId)?.code}</b> {a.name}
            </span>
            <span className={`shrink-0 text-xs ${a.daysLeft <= 2 ? 'font-semibold text-danger' : 'text-ink-2'}`}>
              {dueLabel(a.daysLeft)}
            </span>
          </div>
        ))}
      </Link>
    </Card>
  );
}

export const academic: LyfeModule = {
  id: 'academic',
  name: 'Academic',
  shortName: 'Study',
  icon: GraduationCap,
  tint: 'var(--study)',
  phase: 3,
  Screen: AcademicScreen,
  OverviewCard: AcademicCard,
};
