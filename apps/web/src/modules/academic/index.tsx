import { GraduationCap } from 'lucide-react';
import { placeholder } from '../placeholder';

export const academic = placeholder({
  id: 'academic',
  name: 'Academic',
  shortName: 'Study',
  subtitle: 'Lectures, deadlines and grades',
  icon: GraduationCap,
  tint: 'var(--study)',
  phase: 3,
  features: [
    'Lecture timetable imported from your university calendar feed',
    'Attendance tracking per module',
    'Grades with credit weighting and a projected degree classification',
    'Reminders before lectures and deadlines',
  ],
});
