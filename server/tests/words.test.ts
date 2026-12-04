import { describe, expect, it } from 'vitest';
import { isValidPersianWord, lettersOf, normalizeFa } from '../../src/shared/normalize.js';
import { FA_EXTRA_GUESSES, FA_SOLUTIONS } from '../../src/shared/words/fa.js';
import { guessDictionary, isValidGuess } from '../../src/shared/words/index.js';

describe('normalizeFa', () => {
  it('maps Arabic ي/ك to Persian ی/ک', () => {
    expect(normalizeFa('يكي')).toBe('یکی');
  });

  it('strips diacritics (tashkeel) and tatweel', () => {
    expect(normalizeFa('مَدرسه')).toBe('مدرسه');
    expect(normalizeFa('مــدرسه')).toBe('مدرسه');
  });

  it('strips ZWNJ', () => {
    expect(normalizeFa('می‌روم')).toBe('میروم');
  });
});

describe('word lists', () => {
  const all = [...FA_SOLUTIONS, ...FA_EXTRA_GUESSES];

  it('every word is exactly 5 Persian letters after normalization', () => {
    const bad = all.filter((w) => !isValidPersianWord(w, 5));
    expect(bad).toEqual([]);
  });

  it('lettersOf counts Persian letters, not bytes', () => {
    expect(lettersOf('مدرسه')).toHaveLength(5);
    expect(lettersOf('آسمان')).toHaveLength(5);
  });

  it('no duplicates inside SOLUTIONS', () => {
    expect(new Set(FA_SOLUTIONS).size).toBe(FA_SOLUTIONS.length);
  });

  it('no duplicates inside EXTRA_GUESSES', () => {
    expect(new Set(FA_EXTRA_GUESSES).size).toBe(FA_EXTRA_GUESSES.length);
  });

  it('no overlap between SOLUTIONS and EXTRA_GUESSES', () => {
    const overlap = FA_EXTRA_GUESSES.filter((w) => FA_SOLUTIONS.includes(w));
    expect(overlap).toEqual([]);
  });

  it('no Arabic-script variants remain (ي / ك / ة / ؤ / ئ)', () => {
    // ت is a normal Persian letter — it must NOT be in this class.
    const bad = all.filter((w) => /[يكةؤئ]/.test(normalizeFa(w)));
    expect(bad).toEqual([]);
  });

  it('solution list is big enough for ~a year of daily words', () => {
    expect(FA_SOLUTIONS.length).toBeGreaterThanOrEqual(300);
  });

  it('guess dictionary contains every solution and every extra guess', () => {
    const dict = guessDictionary('fa');
    for (const w of all) expect(dict.has(normalizeFa(w))).toBe(true);
    expect(isValidGuess('مدرسه', 'fa')).toBe(true);
    expect(isValidGuess('ببببب', 'fa')).toBe(false);
  });
});
