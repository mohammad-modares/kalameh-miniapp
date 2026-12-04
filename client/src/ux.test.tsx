/**
 * UX pass tests (4 Dec ~23:30 Tehran): how-to overlay, attempt
 * counter, win/lose end screen, and the visible retry button after a
 * timed-out guess. Drives the real App; the fetch mock mirrors the
 * helpers in App.test.tsx (kept local so this file stands alone).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const TODAY = {
  date: '2026-12-04',
  wordLength: 5,
  maxAttempts: 6,
  played: false,
  nextWordInMs: 3_600_000,
  state: null,
};

const STATS = {
  played: 3,
  wins: 2,
  winPct: 67,
  currentStreak: 3,
  maxStreak: 5,
  distribution: { 1: 0, 2: 1, 3: 1, 4: 1, 5: 0, 6: 0 },
};

const THEMES = { themes: [], owned: [] };

const HOWTO_KEY = 'kalameh:howto:v1';

interface FetchCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetch(
  calls: FetchCall[],
  handlers: {
    today?: () => unknown;
    guess?: (guess: string) => { status: number; body: unknown };
  } = {},
): void {
  globalThis.fetch = vi.fn(
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? init.body : undefined;
      calls.push({ url, method, body });
      if (url.startsWith('/api/today')) {
        return jsonResponse(handlers.today ? handlers.today() : TODAY);
      }
      if (url.startsWith('/api/stats')) return jsonResponse(STATS);
      if (url.startsWith('/api/themes')) return jsonResponse(THEMES);
      if (url.endsWith('/api/guess')) {
        const guess = (JSON.parse(body ?? '{}') as { guess?: string }).guess ?? '';
        const r = handlers.guess
          ? handlers.guess(guess)
          : { status: 200, body: {} };
        return jsonResponse(r.body, r.status);
      }
      return jsonResponse({});
    },
  ) as typeof fetch;
}

function typeWord(word: string): void {
  for (const letter of word) {
    fireEvent.click(screen.getByLabelText(`حرف ${letter}`));
  }
}

function wonState(guess: string): { status: number; body: unknown } {
  return {
    status: 200,
    body: {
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
        answer: guess,
      },
    },
  };
}

describe('how-to overlay', () => {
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

  it('shows on first visit, hides after dismissal, and stays hidden on reload', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      const overlay = await screen.findByTestId('how-to-overlay');
      expect(within(overlay).getByText('چطور بازی کنیم؟')).toBeTruthy();
      expect(
        within(overlay).getByText('حرف درست در جای درست'),
      ).toBeTruthy();

      fireEvent.click(within(overlay).getByText('بستن'));
      expect(screen.queryByTestId('how-to-overlay')).toBeNull();
      expect(JSON.parse(localStorage.getItem(HOWTO_KEY) ?? '{}')).toEqual({
        fa: true,
      });
    } finally {
      unmount();
    }

    // Reload: the overlay stays dismissed for this language.
    const second = render(<App />);
    try {
      await screen.findByRole('grid');
      expect(screen.queryByTestId('how-to-overlay')).toBeNull();
    } finally {
      second.unmount();
    }
  });

  it('reopens from the ? button in the header', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      await screen.findByTestId('how-to-overlay');
      fireEvent.click(
        within(screen.getByTestId('how-to-overlay')).getByText('بستن'),
      );
      expect(screen.queryByTestId('how-to-overlay')).toBeNull();

      fireEvent.click(screen.getByLabelText('چطور بازی کنیم؟'));
      expect(await screen.findByTestId('how-to-overlay')).toBeTruthy();
    } finally {
      unmount();
    }
  });
});

describe('attempt counter', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    localStorage.clear();
    mockFetch(calls, {
      guess: (guess) => ({
        status: 200,
        body: {
          colors: ['absent', 'absent', 'absent', 'absent', 'absent'],
          state: {
            date: '2026-12-04',
            wordLength: 5,
            maxAttempts: 6,
            guesses: [
              {
                guess,
                colors: ['absent', 'absent', 'absent', 'absent', 'absent'],
              },
            ],
            status: 'playing',
            hintsUsed: 0,
          },
        },
      }),
    });
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows the current attempt out of 6 and advances after a guess', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      expect(screen.getByTestId('attempt-counter').textContent).toBe(
        'تلاش ۱ از ۶',
      );
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));
      await vi.waitFor(() => {
        expect(screen.getByTestId('attempt-counter').textContent).toBe(
          'تلاش ۲ از ۶',
        );
      });
    } finally {
      unmount();
    }
  });
});

describe('end screen', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('appears on a win with the result, streak and a single share button', async () => {
    mockFetch(calls, { guess: (guess) => wonState(guess) });
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));

      const end = await screen.findByTestId('end-screen');
      expect(within(end).getByText('🎉 آفرین! حدس زدی')).toBeTruthy();
      expect(within(end).getByText(/رکورد روزها/)).toBeTruthy();
      expect(within(end).getByText(/🔥 ۳/)).toBeTruthy();
      // Exactly one share button in the whole app: the end screen owns it.
      expect(
        screen.getAllByText('📤 اشتراک‌گذاری نتیجه'),
      ).toHaveLength(1);
    } finally {
      unmount();
    }
  });

  it('appears on a loss when the day is already over', async () => {
    const lostState = {
      ...TODAY,
      played: true,
      state: {
        date: '2026-12-04',
        wordLength: 5,
        maxAttempts: 6,
        guesses: Array.from({ length: 6 }, () => ({
          guess: 'مدرسه',
          colors: ['absent', 'absent', 'absent', 'absent', 'absent'],
        })),
        status: 'lost',
        hintsUsed: 0,
        answer: 'تشویق',
      },
    };
    mockFetch(calls, { today: () => lostState });
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      const end = await screen.findByTestId('end-screen');
      expect(
        within(end).getByText('این بار نشد — فردا دوباره تلاش کن'),
      ).toBeTruthy();
      // The answer is shown on the board, once.
      expect(screen.getAllByText('تشویق')).toHaveLength(1);
    } finally {
      unmount();
    }
  });
});

describe('retry after a timed-out guess', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows a retry button and re-submits the same word when clicked', async () => {
    globalThis.fetch = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        calls.push({
          url,
          method: init?.method ?? 'GET',
          body: typeof init?.body === 'string' ? init.body : undefined,
        });
        if (url.endsWith('/api/guess')) {
          // Never resolves on its own; rejects when the client aborts.
          return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted', 'AbortError'));
            });
          });
        }
        let payload: unknown = {};
        if (url.startsWith('/api/today')) payload = TODAY;
        else if (url.startsWith('/api/stats')) payload = STATS;
        else if (url.startsWith('/api/themes')) payload = THEMES;
        return jsonResponse(payload);
      },
    ) as typeof fetch;

    const { unmount } = render(<App />);
    try {
      await vi.advanceTimersByTimeAsync(1000);
      screen.getByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));

      // Past the 60s guess timeout the app recovers with an error…
      await vi.advanceTimersByTimeAsync(61_000);
      expect(
        screen.getByText('خطا در ارسال حدس — دوباره تلاش کنید'),
      ).toBeTruthy();
      // …and a visible retry button for the word still in the row.
      const retry = screen.getByTestId('retry-guess');
      expect(retry.textContent).toBe('تلاش دوباره');
      expect((retry as HTMLButtonElement).disabled).toBe(false);

      fireEvent.click(retry);
      await vi.waitFor(() => {
        expect(
          calls.filter((c) => c.url.endsWith('/api/guess')),
        ).toHaveLength(2);
      });
    } finally {
      unmount();
    }
  });
});
