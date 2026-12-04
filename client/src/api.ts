/**
 * API client — talks to the game server with exactly the contract in the
 * task spec. Base is same-origin in production; in dev Vite proxies /api
 * to http://localhost:3000 (see vite.config.ts).
 *
 * Auth: Telegram WebApp initData is sent as `x-telegram-init-data` on
 * every request when present. Without it (dev preview outside Telegram)
 * the header is omitted and the server's DEV_BYPASS_AUTH flag decides.
 */
import { telegramInitData } from './lib/telegram';
import type {
  GameState,
  GuessResponse,
  LeaderboardResponse,
  ProductId,
  StatsResponse,
  ThemeDef,
  TodayResponse,
} from '../../src/shared/types.js';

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

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const initData = telegramInitData();
  if (initData) headers['x-telegram-init-data'] = initData;

  let res: Response;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new ApiError(0, 'network', 'خطا در اتصال به سرور');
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
  today: (): Promise<TodayResponse> => request<TodayResponse>('/api/today'),

  guess: (guess: string): Promise<GuessResponse> =>
    request<GuessResponse>('/api/guess', {
      method: 'POST',
      body: JSON.stringify({ guess }),
    }),

  stats: (): Promise<StatsResponse> => request<StatsResponse>('/api/stats'),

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
