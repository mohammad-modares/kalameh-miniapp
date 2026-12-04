/**
 * i18n tests: switching language changes the visible strings and the
 * on-screen keyboard, flips the text direction, is persisted, and is
 * sent to the server on the language-scoped API calls.
 *
 * The default (no stored choice, no Telegram language) stays Persian,
 * so the older guess-flow tests keep passing unchanged.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { LANG_STORAGE_KEY } from './i18n';

const TODAY = {
  date: '2026-12-04',
  wordLength: 5,
  maxAttempts: 6,
  played: false,
  nextWordInMs: 3_600_000,
  state: null,
};

const STATS = {
  played: 0,
  wins: 0,
  winPct: 0,
  currentStreak: 0,
  maxStreak: 0,
  distribution: {},
};

const THEMES = { themes: [], owned: [] };

interface FetchCall {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(calls: FetchCall[]): void {
  globalThis.fetch = vi.fn(
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? init.body : undefined;
      calls.push({ url, method, body });
      let payload: unknown = {};
      if (url.startsWith('/api/today')) payload = TODAY;
      else if (url.startsWith('/api/stats')) payload = STATS;
      else if (url.startsWith('/api/themes')) payload = THEMES;
      else if (url.startsWith('/api/guess')) {
        const guess = (JSON.parse(body ?? '{}') as { guess?: string }).guess ?? '';
        payload = {
          colors: ['correct', 'correct', 'correct', 'correct', 'correct'],
          state: {
            date: '2026-12-04',
            wordLength: 5,
            maxAttempts: 6,
            guesses: [
              {
                guess,
                colors: ['correct', 'correct', 'correct', 'correct', 'correct'],
              },
            ],
            status: 'won',
            hintsUsed: 0,
          },
        };
      }
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  ) as typeof fetch;
}

function appRoot(): HTMLElement {
  const root = document.querySelector('.app');
  if (!root) throw new Error('app root not found');
  return root as HTMLElement;
}

async function openSettings(): Promise<void> {
  fireEvent.click(screen.getByLabelText('تنظیمات و تم‌ها'));
  await screen.findByText('زبان');
}

describe('language switching', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    localStorage.clear();
    mockFetch(calls);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('defaults to Persian with an RTL layout and a Persian keyboard', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
        'کلمه‌ی روز',
      );
      expect(appRoot().getAttribute('dir')).toBe('rtl');
      // Persian keyboard: the first-row letter ض is present, Latin q is not.
      expect(screen.getByLabelText('حرف ض')).toBeTruthy();
      expect(screen.queryByLabelText('Letter q')).toBeNull();
      // The initial load asks the server in Persian.
      expect(
        calls.some((c) => c.url === '/api/today?lang=fa'),
      ).toBe(true);
    } finally {
      unmount();
    }
  });

  it('switching to English changes the strings, keyboard and direction', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      await openSettings();

      fireEvent.click(screen.getByText('English'));

      // The title, button labels and keyboard follow the new language.
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Word of the Day' }),
      ).toBeTruthy();
      expect(appRoot().getAttribute('dir')).toBe('ltr');
      expect(appRoot().getAttribute('lang')).toBe('en-US');
      expect(screen.getByLabelText('Letter q')).toBeTruthy();
      expect(screen.queryByLabelText('حرف ض')).toBeNull();
      expect(screen.getByLabelText('Submit guess')).toBeTruthy();
      // The choice is persisted and the server is re-queried in English.
      expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
      await vi.waitFor(() => {
        expect(
          calls.some((c) => c.url === '/api/today?lang=en'),
        ).toBe(true);
      });
    } finally {
      unmount();
    }
  });

  it('switching to Arabic keeps RTL and shows the Arabic keyboard', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      await openSettings();

      fireEvent.click(screen.getByText('العربية'));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'كلمة اليوم' }),
      ).toBeTruthy();
      expect(appRoot().getAttribute('dir')).toBe('rtl');
      expect(appRoot().getAttribute('lang')).toBe('ar');
      expect(screen.getByLabelText('حرف ض')).toBeTruthy();
      expect(screen.getByLabelText('إرسال التخمين')).toBeTruthy();
      expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('ar');
      await vi.waitFor(() => {
        expect(
          calls.some((c) => c.url === '/api/today?lang=ar'),
        ).toBe(true);
      });
    } finally {
      unmount();
    }
  });

  it('a stored language choice is used on the next load', async () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'es');
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      expect(
        screen.getByRole('heading', { level: 1 }).textContent,
      ).toBe('Palabra del día');
      expect(appRoot().getAttribute('dir')).toBe('ltr');
      expect(screen.getByLabelText('Letra q')).toBeTruthy();
      expect(screen.getByLabelText('Enviar intento')).toBeTruthy();
      expect(
        calls.some((c) => c.url === '/api/today?lang=es'),
      ).toBe(true);
    } finally {
      unmount();
    }
  });

  it('a guess is sent with the selected language', async () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'en');
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      for (const letter of 'apple') {
        fireEvent.click(screen.getByLabelText(`Letter ${letter}`));
      }
      fireEvent.click(screen.getByLabelText('Submit guess'));
      await vi.waitFor(() => {
        expect(
          calls.some(
            (c) =>
              c.url.endsWith('/api/guess') &&
              c.method === 'POST' &&
              JSON.parse(c.body ?? '{}').lang === 'en',
          ),
        ).toBe(true);
      });
    } finally {
      unmount();
    }
  });
});
