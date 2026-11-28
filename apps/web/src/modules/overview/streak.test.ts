import { describe, expect, it } from 'vitest';
import { streak } from './TodayDials';

describe('streak', () => {
  it('counts back from today', () => {
    expect(streak(new Set(['2026-11-28', '2026-11-27', '2026-11-26', '2026-11-24']), '2026-11-28')).toBe(3);
  });
  it("starts from yesterday when today isn't done yet", () => {
    expect(streak(new Set(['2026-11-27', '2026-11-26']), '2026-11-28')).toBe(2);
  });
  it('is zero with a gap', () => {
    expect(streak(new Set(['2026-11-25']), '2026-11-28')).toBe(0);
  });
});
