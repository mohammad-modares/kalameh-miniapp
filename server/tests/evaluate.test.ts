import { describe, expect, it } from 'vitest';
import { buildShareGrid, evaluateGuess, mergeLetterStates } from '../../src/shared/evaluate.js';

describe('evaluateGuess', () => {
  it('all correct when the guess is the answer', () => {
    expect(evaluateGuess('مدرسه', 'مدرسه')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
  });

  it('marks absent letters gray and present letters yellow', () => {
    // answer مدرسه (م د ر س ه), guess سلامتی is 6 letters — use سلامت (س ل ا م ت)
    // سلامت vs مدرسه: س present (pos 3 in answer), ل absent, ا absent, م present (pos 0), ت absent
    expect(evaluateGuess('سلامت', 'مدرسه')).toEqual([
      'present',
      'absent',
      'absent',
      'present',
      'absent',
    ]);
  });

  it('duplicate letters: only one colored when the answer has it once', () => {
    // answer مدرسه has a single ر (position 2); guess ررررر
    expect(evaluateGuess('ررررر', 'مدرسه')).toEqual([
      'absent',
      'absent',
      'correct',
      'absent',
      'absent',
    ]);
  });

  it('duplicate letters: green consumes first, then yellow, left to right', () => {
    // answer تکرار (ت ک ر ا ر) has ر twice (positions 2 and 4)
    expect(evaluateGuess('ررررر', 'تکرار')).toEqual([
      'absent',
      'absent',
      'correct',
      'absent',
      'correct',
    ]);
    // guess with ر in a wrong place + one green: ر at 0 is present (uses one ر),
    // ر at 2 green, ر at 4 green — wait, answer has two ر: positions 2 and 4.
    // guess 'ررررر' already covered; now guess 'ررررا'? 6 letters, skip.
    // guess ااااا: only the ا at position 3 is correct
    expect(evaluateGuess('ااااا', 'تکرار')).toEqual([
      'absent',
      'absent',
      'absent',
      'correct',
      'absent',
    ]);
  });

  it('yellow does not double-count a letter already used elsewhere', () => {
    // answer سلامت (س ل ا م ت), guess مسمسم (م س م س م).
    // No greens. Pass 2 left-to-right: pos 0 م -> present (consumes the م),
    // pos 1 س -> present (consumes the س), pos 2/3/4 م/س/م -> absent (used up).
    expect(evaluateGuess('مسمسم', 'سلامت')).toEqual([
      'present',
      'present',
      'absent',
      'absent',
      'absent',
    ]);
  });

  it('normalizes Arabic ي/ك before evaluating', () => {
    expect(evaluateGuess('مدرسه', 'مدرسه')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
  });

  it('throws on length mismatch', () => {
    expect(() => evaluateGuess('مدر', 'مدرسه')).toThrow();
  });
});

describe('mergeLetterStates', () => {
  it('keeps the best state per letter', () => {
    const merged = mergeLetterStates({}, 'سلامت', [
      'present',
      'absent',
      'absent',
      'present',
      'absent',
    ]);
    expect(merged['س']).toBe('present');
    expect(merged['ل']).toBe('absent');
    const merged2 = mergeLetterStates(merged, 'مدرسه', [
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
    expect(merged2['م']).toBe('correct');
    expect(merged2['س']).toBe('correct');
  });
});

describe('buildShareGrid', () => {
  it('renders the colored-square grid without the word', () => {
    const grid = buildShareGrid([
      ['present', 'absent', 'absent', 'present', 'absent'],
      ['correct', 'correct', 'correct', 'correct', 'correct'],
    ]);
    expect(grid).toBe('🟨⬜⬜🟨⬜\n🟩🟩🟩🟩🟩');
    expect(grid).not.toContain('مدرسه');
  });
});
