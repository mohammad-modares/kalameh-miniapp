import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { utcDateString } from '../../src/shared/daily.js';
import { FA_SOLUTIONS } from '../../src/shared/words/fa.js';
import {
  answerFor,
  currentStreak,
  maxStreak,
  restorable,
  statsFor,
  submitGuess,
} from '../src/game.js';
import { createStore, type Store } from '../src/store.js';

function winPlay(userId: number, date: string, attempts = 3) {
  const answer = answerFor(date);
  return {
    userId,
    date,
    guesses: Array.from({ length: attempts }, () => ({
      guess: answer,
      colors: ['correct', 'correct', 'correct', 'correct', 'correct'] as const,
    })).map((g) => ({ guess: g.guess, colors: [...g.colors] as Array<'correct' | 'present' | 'absent'> })),
    won: true,
    finished: true,
    hints: [] as number[],
    shared: false,
    chatInstance: null,
  };
}

describe('game flow (store-backed)', () => {
  let dir: string;
  let store: Store;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'kalameh-test-'));
    store = createStore(dir);
  });

  afterEach(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('rejects guesses not in the dictionary', () => {
    const res = submitGuess(store, 7, 'ببببب', null);
    expect(res).toEqual({ error: 'not_in_dictionary' });
  });

  it('rejects guesses of the wrong length', () => {
    expect(submitGuess(store, 7, 'مدر', null)).toEqual({ error: 'invalid_length' });
  });

  it('rejects a repeated guess without burning an attempt', () => {
    const today = utcDateString();
    const answer = answerFor(today);
    const wrong = FA_SOLUTIONS.find((w) => w !== answer) ?? 'مدرسه';
    const first = submitGuess(store, 7, wrong, null);
    expect('colors' in first).toBe(true);
    // The client re-submits when the first response was lost (timeout /
    // dropped connection); the repeat must not cost a second attempt.
    expect(submitGuess(store, 7, wrong, null)).toEqual({ error: 'duplicate_guess' });
    expect(store.getPlay(7, today)?.guesses).toHaveLength(1);
    // A different word still works after the duplicate rejection.
    const second = submitGuess(store, 7, answer, null);
    expect('state' in second).toBe(true);
  });

  it('accepts a dictionary word, returns colors, and wins on the answer', () => {
    const today = utcDateString();
    const answer = answerFor(today);
    const wrong = FA_SOLUTIONS.find((w) => w !== answer) ?? 'مدرسه';
    const first = submitGuess(store, 7, wrong, null);
    expect('colors' in first).toBe(true);
    if ('colors' in first) {
      expect(first.colors).toHaveLength(5);
      expect(first.state.status).toBe('playing');
      expect(first.state.answer).toBeUndefined(); // never revealed mid-game
    }
    const second = submitGuess(store, 7, answer, null);
    expect('state' in second).toBe(true);
    if ('state' in second) {
      expect(second.state.status).toBe('won');
      expect(second.state.answer).toBe(answer); // revealed only after the win
      expect(second.colors).toEqual(['correct', 'correct', 'correct', 'correct', 'correct']);
    }
    const third = submitGuess(store, 7, answer, null);
    expect(third).toEqual({ error: 'game_over' });
  });

  it('loses after 6 wrong guesses and reveals the answer', () => {
    const today = utcDateString();
    const answer = answerFor(today);
    const wrong = FA_SOLUTIONS.filter((w) => w !== answer).slice(0, 6);
    let last: ReturnType<typeof submitGuess> | undefined;
    for (const w of wrong) last = submitGuess(store, 7, w, null);
    expect(last && 'state' in last ? last.state.status : null).toBe('lost');
    expect(last && 'state' in last ? last.state.answer : null).toBe(answer);
  });

  it('computes streaks across consecutive won days', () => {
    store.savePlay(winPlay(7, '2026-12-01'));
    store.savePlay(winPlay(7, '2026-12-02'));
    store.savePlay(winPlay(7, '2026-12-03'));
    expect(currentStreak(store, 7, '2026-12-03')).toBe(3);
    expect(maxStreak(store, 7)).toBe(3);
    // a gap breaks the current streak
    store.savePlay(winPlay(7, '2026-12-05'));
    expect(currentStreak(store, 7, '2026-12-05')).toBe(1);
    expect(maxStreak(store, 7)).toBe(3);
    // yesterday (12-04) missed + day before (12-03) won = restorable on 12-05
    expect(restorable(store, 7, '2026-12-05')).toBe(true);
    // on 12-04 itself, yesterday (12-03) was won — nothing to restore
    expect(restorable(store, 7, '2026-12-04')).toBe(false);
    // on 12-06, yesterday (12-05) was won — nothing to restore
    expect(restorable(store, 7, '2026-12-06')).toBe(false);
    // on 12-08, yesterday (12-07) AND the day before (12-06) were both missed
    expect(restorable(store, 7, '2026-12-08')).toBe(false);
  });

  it('stats aggregate played / wins / distribution', () => {
    store.savePlay(winPlay(7, '2026-12-01', 3));
    store.savePlay(winPlay(7, '2026-12-02', 5));
    const lost = winPlay(7, '2026-12-03', 6);
    lost.won = false;
    store.savePlay(lost);
    const stats = statsFor(store, 7);
    expect(stats.played).toBe(3);
    expect(stats.wins).toBe(2);
    expect(stats.winPct).toBe(67);
    expect(stats.distribution).toEqual({ 3: 1, 5: 1 });
  });
});
