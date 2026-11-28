export interface CheckIn {
  mood: number; // 1–5
  energy: number; // 1–5
  stress: number; // 1–5
  note?: string;
}

export const CHECKIN = 'health.checkin';

export const SCALES: { key: keyof Omit<CheckIn, 'note'>; label: string; low: string; high: string }[] = [
  { key: 'mood', label: 'Mood', low: 'Low', high: 'Great' },
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Charged' },
  { key: 'stress', label: 'Stress', low: 'Calm', high: 'Overwhelmed' },
];
