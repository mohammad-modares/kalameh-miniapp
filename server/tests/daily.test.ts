import { describe, expect, it } from 'vitest';
import { dailyWord, dailyWordIndex, msUntilNextWord, utcDateString } from '../../src/shared/daily.js';
import { FA_SOLUTIONS } from '../../src/shared/words/fa.js';

describe('daily word', () => {
  it('is deterministic for a date', () => {
    expect(dailyWord('2026-12-04', FA_SOLUTIONS)).toBe(dailyWord('2026-12-04', FA_SOLUTIONS));
    expect(dailyWordIndex('2026-12-04', FA_SOLUTIONS.length)).toBe(
      dailyWordIndex('2026-12-04', FA_SOLUTIONS.length),
    );
  });

  it('differs across dates (spot check over a year)', () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 365; day++) {
      const d = new Date(Date.UTC(2026, 0, day));
      seen.add(dailyWord(d.toISOString().slice(0, 10), FA_SOLUTIONS));
    }
    // 352 solutions over 365 days: birthday collisions mean ~227 distinct
    // (352 * (1 - e^(-365/352))); just check the spread is healthy.
    expect(seen.size).toBeGreaterThan(200);
  });

  it('always picks a word from the solution list', () => {
    for (const date of ['2026-01-01', '2026-06-15', '2027-03-03']) {
      expect(FA_SOLUTIONS).toContain(dailyWord(date, FA_SOLUTIONS));
    }
  });

  it('utcDateString returns YYYY-MM-DD', () => {
    expect(utcDateString(new Date('2026-12-04T10:00:00Z'))).toBe('2026-12-04');
  });

  it('msUntilNextWord is within one day', () => {
    const ms = msUntilNextWord(new Date('2026-12-04T10:00:00Z'));
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(24 * 60 * 60 * 1000);
  });
});
