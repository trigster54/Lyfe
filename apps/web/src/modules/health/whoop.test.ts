import { describe, expect, it } from 'vitest';
import { recoveryBand, toDays, toWorkouts } from './whoop';

describe('toDays', () => {
  it('joins cycle, recovery and sleep into one day', () => {
    const days = toDays(
      [
        {
          id: 2,
          start: '2026-11-28T07:00:00.000Z',
          end: null,
          score_state: 'SCORED',
          score: { strain: 8.456, kilojoule: 8368, average_heart_rate: 70, max_heart_rate: 150 },
        },
        {
          id: 1,
          start: '2026-11-27T07:30:00.000Z',
          end: '2026-11-28T07:00:00.000Z',
          score_state: 'SCORED',
          score: { strain: 14.2, kilojoule: 12552, average_heart_rate: 75, max_heart_rate: 180 },
        },
      ],
      [
        {
          cycle_id: 2,
          sleep_id: 's2',
          created_at: '2026-11-28T07:05:00Z',
          score_state: 'SCORED',
          score: { recovery_score: 71.6, resting_heart_rate: 52.2, hrv_rmssd_milli: 64.8 },
        },
      ],
      [
        {
          id: 's2',
          start: '2026-11-27T23:00:00Z',
          end: '2026-11-28T07:00:00Z',
          nap: false,
          score_state: 'SCORED',
          score: {
            stage_summary: { total_in_bed_time_milli: 8 * 3_600_000, total_awake_time_milli: 30 * 60_000 },
            sleep_performance_percentage: 88,
          },
        },
      ],
    );
    expect(days).toEqual([
      { date: '2026-11-28', strain: 8.5, calories: 2000, recovery: 72, hrv: 65, restingHr: 52, sleepHours: 7.5, sleepPerformance: 88 },
      { date: '2026-11-27', strain: 14.2, calories: 3000 },
    ]);
  });

  it('skips unscored data', () => {
    const days = toDays([{ id: 1, start: '2026-11-28T07:00:00Z', score_state: 'PENDING_SCORE' }], [], []);
    expect(days).toEqual([{ date: '2026-11-28' }]);
  });
});

describe('recoveryBand', () => {
  it('uses WHOOP bands', () => {
    expect(recoveryBand(67)).toBe('green');
    expect(recoveryBand(66)).toBe('yellow');
    expect(recoveryBand(34)).toBe('yellow');
    expect(recoveryBand(33)).toBe('red');
  });
});

describe('toWorkouts', () => {
  it('keeps scored workouts, newest first', () => {
    const ws = toWorkouts([
      {
        id: 'a',
        start: '2026-11-27T18:00:00Z',
        end: '2026-11-27T19:00:00Z',
        score_state: 'SCORED',
        score: { strain: 11.26, average_heart_rate: 140.4, max_heart_rate: 180 },
      },
      {
        id: 'b',
        start: '2026-11-28T05:15:00Z',
        end: '2026-11-28T06:30:00Z',
        score_state: 'SCORED',
        score: { strain: 14.21, average_heart_rate: 151, max_heart_rate: 188 },
      },
      { id: 'c', start: '2026-11-28T09:00:00Z', end: '2026-11-28T09:30:00Z', score_state: 'PENDING_SCORE' },
    ]);
    expect(ws.map((w) => [w.id, w.strain, w.avgHr])).toEqual([
      ['b', 14.2, 151],
      ['a', 11.3, 140],
    ]);
  });
});
