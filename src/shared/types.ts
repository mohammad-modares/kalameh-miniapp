import type { LanguageCode } from './languages.js';

export type LetterState = 'correct' | 'present' | 'absent';

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GuessResult {
  guess: string;
  colors: LetterState[];
}

export interface GameState {
  date: string;
  /** Language this game is played in (echo of the requested lang). */
  lang?: LanguageCode;
  wordLength: number;
  maxAttempts: number;
  guesses: GuessResult[];
  status: GameStatus;
  /** The answer is only ever included once the game is over (won or lost). */
  answer?: string;
  hintsUsed: number;
}

export interface TodayResponse {
  date: string;
  /** Language the response is for (the resolved lang, see resolveLang). */
  lang?: LanguageCode;
  wordLength: number;
  maxAttempts: number;
  played: boolean;
  state?: GameState;
  nextWordInMs: number;
}

export interface GuessResponse {
  colors: LetterState[];
  state: GameState;
}

export interface StatsResponse {
  played: number;
  wins: number;
  winPct: number;
  currentStreak: number;
  maxStreak: number;
  /** attempts -> number of games won in that many attempts */
  distribution: Record<number, number>;
}

export interface LeaderboardEntry {
  userId: number;
  firstName: string;
  username?: string | null;
  wins: number;
  currentStreak: number;
  todayAttempts: number | null;
  todayWon: boolean;
}

export interface LeaderboardResponse {
  chatInstance: string | null;
  entries: LeaderboardEntry[];
  meUserId: number;
}

export type ProductId = 'hint' | 'streak_restore' | 'theme';

export interface ThemeDef {
  id: string;
  nameFa: string;
  name: string;
  priceStars: number;
  /** 0 = free. */
  free: boolean;
  colors: {
    background: string;
    surface: string;
    text: string;
    muted: string;
    accent: string;
    correct: string;
    present: string;
    absent: string;
    keyBg: string;
    keyText: string;
  };
}
