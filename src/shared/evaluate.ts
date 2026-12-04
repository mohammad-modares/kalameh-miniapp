import { lettersOf, normalizeFa, normalizeWord } from './normalize.js';
import type { LanguageCode } from './languages.js';
import type { LetterState } from './types.js';

/**
 * Standard Wordle evaluation with correct duplicate-letter handling.
 *
 * Pass 1 (green): a letter in the exact position consumes one matching
 * letter from the answer. Pass 2 (yellow): remaining letters only match
 * letters still unused in the answer, left to right.
 *
 * Example: answer = "مدرسه", guess = "مدرسه" -> all correct.
 * Example: answer has one "ر" and the guess has two "ر": the first
 * (green, if in place) consumes it; the second is absent unless another
 * "ر" remains.
 *
 * `lang` selects the normalization (default 'fa'): a Spanish guess with
 * accents ("árbol") evaluates in its canonical form ("arbol"), so the
 * guess and the answer must go through the same per-language path.
 */
export function evaluateGuess(
  rawGuess: string,
  rawAnswer: string,
  lang: LanguageCode = 'fa',
): LetterState[] {
  const guess = lettersOf(rawGuess, lang);
  const answer = lettersOf(rawAnswer, lang);
  if (guess.length !== answer.length) {
    throw new Error(`guess length ${guess.length} != answer length ${answer.length}`);
  }
  const result: LetterState[] = new Array(guess.length).fill('absent');
  const remaining: Array<string | null> = [...answer];

  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === answer[i]) {
      result[i] = 'correct';
      remaining[i] = null;
    }
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === 'correct') continue;
    const idx = remaining.indexOf(guess[i]);
    if (idx !== -1) {
      result[i] = 'present';
      remaining[idx] = null;
    }
  }
  return result;
}

/** Merge a guess's colors into the keyboard letter states (best wins). */
export function mergeLetterStates(
  current: Record<string, LetterState>,
  guess: string,
  colors: LetterState[],
): Record<string, LetterState> {
  const rank: Record<LetterState, number> = { absent: 0, present: 1, correct: 2 };
  const next = { ...current };
  lettersOf(guess).forEach((ch, i) => {
    if (!next[ch] || rank[colors[i]] > rank[next[ch]]) next[ch] = colors[i];
  });
  return next;
}

/** Build the shareable emoji grid from a finished game (never reveals the word). */
export function buildShareGrid(colorsPerGuess: LetterState[][]): string {
  const map: Record<LetterState, string> = { correct: '🟩', present: '🟨', absent: '⬜' };
  return colorsPerGuess.map((row) => row.map((c) => map[c]).join('')).join('\n');
}

export { normalizeFa, normalizeWord };
