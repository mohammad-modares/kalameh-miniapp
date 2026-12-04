/**
 * API client — talks to the game server with exactly the contract in the
 * task spec.
 *
 * Base URL: same-origin by default (the Mini App is served from the same
 * origin as the API). When the client is deployed separately from the API
 * (e.g. Netlify static hosting + Render API server), set VITE_API_URL at
 * build time to the server's public URL, e.g.
 * https://kalameh-server.onrender.com — it is baked into the build.
 *
 * Auth: Telegram WebApp initData is sent as `x-telegram-init-data` on
 * every request when present. Without it (dev preview outside Telegram)
 * the header is omitted and the server's DEV_BYPASS_AUTH flag decides.
 */
import { telegramInitData } from './lib/telegram';
import type { LanguageCode } from '../../src/shared/languages.js';
import type {
  GameState,
  GuessResponse,
  LeaderboardResponse,
  ProductId,
  StatsResponse,
  ThemeDef,
  TodayResponse,
} from '../../src/shared/types.js';

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(
  /\/$/,
  '',
);

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, code?: string, message?: string) {
    super(message ?? code ?? `API error ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const initData = telegramInitData();
  if (initData) headers['x-telegram-init-data'] = initData;

  const { timeoutMs, ...fetchOptions } = options ?? {};
  // Bound how long a request may hang. Without this, a stalled guess
  // (Render free-tier cold start, flaky network) leaves the app in `busy`
  // forever: the whole keyboard stays disabled, delete does nothing, and
  // the user gets no feedback and no way to retry. The timeout turns a
  // hang into a normal error the caller can recover from.
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let signal = fetchOptions.signal;
  if (timeoutMs) {
    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    signal = controller.signal;
  }

  let res: Response;
  try {
    res = await fetch(API_BASE + path, { ...fetchOptions, headers, signal });
  } catch {
    // User-facing text comes from the caller's localized strings via
    // err.code === 'network'; no message is hardcoded here.
    throw new ApiError(0, 'network');
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }

  if (!res.ok) {
    let code: string | undefined;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object' && 'error' in body) {
        const err = (body as { error: unknown }).error;
        if (typeof err === 'string') code = err;
      }
    } catch {
      /* Non-JSON error body — ignore. */
    }
    throw new ApiError(res.status, code);
  }

  // 200 with an empty body (e.g. POST /api/share) is fine.
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export interface HintResponse {
  letter: string;
  position: number;
}

export interface ThemesResponse {
  themes: ThemeDef[];
  owned: string[];
}

export const api = {
  /**
   * A bounded timeout keeps a stalled read from hanging the caller
   * forever (Render free-tier cold start, flaky network). The initial
   * load passes 60s to cover a cold start; the guess re-sync passes 30s
   * because the guess itself already waited 60s.
   *
   * `lang` is sent on every language-scoped call (today/guess/stats):
   * the daily word, dictionary and stats are per language server-side.
   * Until the server reads it, the extra query/body field is ignored.
   */
  today: (lang: LanguageCode, timeoutMs?: number): Promise<TodayResponse> =>
    timeoutMs
      ? request<TodayResponse>(`/api/today?lang=${lang}`, { timeoutMs })
      : request<TodayResponse>(`/api/today?lang=${lang}`),

  guess: (guess: string, lang: LanguageCode): Promise<GuessResponse> =>
    request<GuessResponse>('/api/guess', {
      method: 'POST',
      body: JSON.stringify({ guess, lang }),
      // Covers a Render free-tier cold start (~50s) while still bounding
      // the freeze: without this the keyboard stays locked indefinitely.
      timeoutMs: 60_000,
    }),

  stats: (lang: LanguageCode): Promise<StatsResponse> =>
    request<StatsResponse>(`/api/stats?lang=${lang}`),

  leaderboard: (chatId?: string): Promise<LeaderboardResponse> =>
    request<LeaderboardResponse>(
      chatId ? `/api/leaderboard?chatId=${encodeURIComponent(chatId)}` : '/api/leaderboard',
    ),

  /** Records a completed share; 200 with no body. */
  share: (): Promise<void> =>
    request<void>('/api/share', { method: 'POST', body: '{}' }),

  purchase: (
    product: ProductId,
    themeId?: string,
  ): Promise<{ invoiceLink: string }> =>
    request<{ invoiceLink: string }>('/api/purchase', {
      method: 'POST',
      body: JSON.stringify(themeId ? { product, themeId } : { product }),
    }),

  hint: (): Promise<HintResponse> =>
    request<HintResponse>('/api/hint', { method: 'POST', body: '{}' }),

  streakRestore: (): Promise<{ ok: boolean; currentStreak: number }> =>
    request<{ ok: boolean; currentStreak: number }>('/api/streak-restore', {
      method: 'POST',
      body: '{}',
    }),

  themes: (): Promise<ThemesResponse> => request<ThemesResponse>('/api/themes'),
};

export type { GameState };
