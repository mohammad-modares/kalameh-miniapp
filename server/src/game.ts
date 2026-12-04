import { dailyWord, msUntilNextWord, utcDateString, utcYesterdayString } from '../../src/shared/daily.js';
import { evaluateGuess } from '../../src/shared/evaluate.js';
import { DEFAULT_LANGUAGE, type LanguageCode } from '../../src/shared/languages.js';
import { lettersOf, normalizeWord } from '../../src/shared/normalize.js';
import { isValidGuess, WORD_LISTS } from '../../src/shared/words/index.js';
import type { GameState, GuessResult, StatsResponse } from '../../src/shared/types.js';
import type { PlayRow, Store } from './store.js';

export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

/**
 * The word of the day for one (date, lang) pair — deterministic: same
 * date + same language always gives the same word, for every player.
 * Each language has its own solution list, so the words differ per lang.
 */
export function answerFor(date: string, lang: LanguageCode = DEFAULT_LANGUAGE): string {
  return dailyWord(date, WORD_LISTS[lang].solutions);
}

/** Previous UTC date (YYYY-MM-DD). */
export function prevDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function newPlay(
  userId: number,
  date: string,
  chatInstance: string | null,
  lang: LanguageCode = DEFAULT_LANGUAGE,
): PlayRow {
  return {
    userId,
    date,
    lang,
    guesses: [],
    won: false,
    finished: false,
    hints: [],
    shared: false,
    chatInstance,
  };
}

/** Language of a play — plays built before the i18n pass have no `lang` and count as Persian. */
export function playLang(play: PlayRow): LanguageCode {
  return play.lang ?? DEFAULT_LANGUAGE;
}

export function playToState(play: PlayRow): GameState {
  const lang = playLang(play);
  const state: GameState = {
    date: play.date,
    lang,
    wordLength: WORD_LENGTH,
    maxAttempts: MAX_ATTEMPTS,
    guesses: play.guesses,
    status: play.finished ? (play.won ? 'won' : 'lost') : 'playing',
    hintsUsed: play.hints.length,
  };
  // The answer is revealed ONLY once the game is over.
  if (play.finished) state.answer = answerFor(play.date, lang);
  return state;
}

/** Dates the user has "won" in one language (real wins + paid streak restores). */
export function wonDates(store: Store, userId: number, lang: LanguageCode = DEFAULT_LANGUAGE): Set<string> {
  const won = new Set<string>();
  for (const p of store.getPlays(userId)) {
    if (playLang(p) === lang && p.won) won.add(p.date);
  }
  for (const d of store.getRestoredDates(userId, lang)) won.add(d);
  return won;
}

export function currentStreak(
  store: Store,
  userId: number,
  today: string = utcDateString(),
  lang: LanguageCode = DEFAULT_LANGUAGE,
): number {
  const won = wonDates(store, userId, lang);
  let streak = 0;
  let d = won.has(today) ? today : utcYesterdayString(new Date(`${today}T00:00:00Z`));
  while (won.has(d)) {
    streak++;
    d = prevDate(d);
  }
  return streak;
}

export function maxStreak(store: Store, userId: number, lang: LanguageCode = DEFAULT_LANGUAGE): number {
  const won = [...wonDates(store, userId, lang)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of won) {
    run = prev !== null && prevDate(d) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function statsFor(store: Store, userId: number, lang: LanguageCode = DEFAULT_LANGUAGE): StatsResponse {
  const plays = store
    .getPlays(userId)
    .filter((p) => playLang(p) === lang && p.guesses.length > 0);
  const wins = plays.filter((p) => p.won);
  const distribution: Record<number, number> = {};
  for (const p of wins) distribution[p.guesses.length] = (distribution[p.guesses.length] ?? 0) + 1;
  return {
    played: plays.length,
    wins: wins.length,
    winPct: plays.length === 0 ? 0 : Math.round((wins.length / plays.length) * 100),
    currentStreak: currentStreak(store, userId, utcDateString(), lang),
    maxStreak: maxStreak(store, userId, lang),
    distribution,
  };
}

export type GuessError = 'invalid_length' | 'not_in_dictionary' | 'game_over' | 'duplicate_guess';

/** Validate + evaluate one guess against today's answer in `lang`. Returns colors or an error. */
export function submitGuess(
  store: Store,
  userId: number,
  rawGuess: string,
  chatInstance: string | null,
  today: string = utcDateString(),
  lang: LanguageCode = DEFAULT_LANGUAGE,
): { colors: GuessResult['colors']; state: GameState } | { error: GuessError } {
  const guess = normalizeWord(rawGuess, lang);
  if (lettersOf(guess, lang).length !== WORD_LENGTH) return { error: 'invalid_length' };
  if (!isValidGuess(guess, lang)) return { error: 'not_in_dictionary' };

  let play = store.getPlay(userId, today, lang);
  if (!play) play = newPlay(userId, today, chatInstance, lang);
  if (play.finished) return { error: 'game_over' };

  // A word already submitted today must not burn a second attempt: the
  // client re-submits when the first response was lost (timeout / dropped
  // connection), and the re-sync then surfaces the original evaluation.
  if (play.guesses.some((g) => g.guess === guess)) return { error: 'duplicate_guess' };

  const colors = evaluateGuess(guess, answerFor(today, lang), lang);
  play.guesses = [...play.guesses, { guess, colors }];
  if (colors.every((c) => c === 'correct')) {
    play.won = true;
    play.finished = true;
  } else if (play.guesses.length >= MAX_ATTEMPTS) {
    play.finished = true;
  }
  store.savePlay(play);
  return { colors, state: playToState(play) };
}

/**
 * Pick the next hint letter: the leftmost position that is neither already
 * green in a previous guess nor already hinted. Returns null when nothing
 * is left to reveal (should not happen mid-game).
 */
export function nextHint(play: PlayRow): { letter: string; position: number } | null {
  const lang = playLang(play);
  const answer = lettersOf(answerFor(play.date, lang), lang);
  const knownCorrect = new Set<number>();
  for (const g of play.guesses) {
    lettersOf(g.guess, lang).forEach((ch, i) => {
      if (g.colors[i] === 'correct') knownCorrect.add(i);
    });
  }
  for (let i = 0; i < answer.length; i++) {
    if (!knownCorrect.has(i) && !play.hints.includes(i)) {
      return { letter: answer[i], position: i };
    }
  }
  return null;
}

/** Can the user restore the streak today? (yesterday missed, day before won) */
export function restorable(
  store: Store,
  userId: number,
  today: string = utcDateString(),
  lang: LanguageCode = DEFAULT_LANGUAGE,
): boolean {
  const won = wonDates(store, userId, lang);
  const yesterday = utcYesterdayString(new Date(`${today}T00:00:00Z`));
  const dayBefore = prevDate(yesterday);
  return !won.has(yesterday) && won.has(dayBefore);
}

export { msUntilNextWord };
