/**
 * Regression tests for the guess flow (smoke test 4 Dec ~22:00 Tehran):
 * typing مدرسه showed all 5 letters in row 1, yet "ثبت حدس" answered
 * "کلمه باید ۵ حرف باشد" and ⌫ removed nothing, so no guess ever
 * reached the server. These tests drive the real App through the
 * on-screen keyboard and assert the guess is submitted and delete works.
 */
import { fireEvent, render, screen } from '@testing-library/react';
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
      if (url.endsWith('/api/today')) payload = TODAY;
      else if (url.endsWith('/api/stats')) payload = STATS;
      else if (url.endsWith('/api/themes')) payload = THEMES;
      else if (url.endsWith('/api/guess')) {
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

function typeWord(word: string): void {
  for (const letter of word) {
    fireEvent.click(screen.getByLabelText(`حرف ${letter}`));
  }
}

describe('guess flow', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    mockFetch(calls);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('submits a 5-letter word typed on the on-screen keyboard', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      typeWord('مدرسه');
      expect(screen.getByRole('grid').textContent).toContain('مدرسه');

      fireEvent.click(screen.getByLabelText('ثبت حدس'));

      await vi.waitFor(() => {
        expect(
          calls.some(
            (c) =>
              c.url.endsWith('/api/guess') &&
              c.method === 'POST' &&
              JSON.parse(c.body ?? '{}').guess === 'مدرسه',
          ),
        ).toBe(true);
      });
      // No "must be 5 letters" toast may appear for a full word.
      expect(screen.queryByText(/کلمه باید .* حرف باشد/)).toBeNull();
    } finally {
      unmount();
    }
  });

  it('delete removes the last typed letter', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      typeWord('مدرسه');
      expect(screen.getByRole('grid').textContent).toContain('مدرسه');

      fireEvent.click(screen.getByLabelText('پاک کردن حرف'));

      // The last tile of the current row is empty again: the row reads مدرس.
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      expect(rows[0]?.textContent).toBe('مدرس');
      expect(
        calls.some((c) => c.url.endsWith('/api/guess')),
      ).toBe(false);
    } finally {
      unmount();
    }
  });

  it('submit with fewer than 5 letters shows the length toast', async () => {
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      typeWord('مدر');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));
      expect(await screen.findByText(/کلمه باید .* حرف باشد/)).toBeTruthy();
      expect(
        calls.some((c) => c.url.endsWith('/api/guess')),
      ).toBe(false);
    } finally {
      unmount();
    }
  });
});

/**
 * A hung /api/guess must not freeze the app forever: the request times
 * out, the keyboard unlocks, and the user can delete or retry.
 * (Render free-tier cold starts + flaky networks stall requests this way.)
 */
function mockFetchHanging(
  calls: FetchCall[],
  todayImpl: () => unknown,
): void {
  globalThis.fetch = vi.fn(
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? init.body : undefined;
      calls.push({ url, method, body });
      if (url.endsWith('/api/guess')) {
        // Never resolves on its own; rejects when the client aborts.
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted', 'AbortError'));
          });
        });
      }
      let payload: unknown = {};
      if (url.endsWith('/api/today')) payload = todayImpl();
      else if (url.endsWith('/api/stats')) payload = STATS;
      else if (url.endsWith('/api/themes')) payload = THEMES;
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  ) as typeof fetch;
}

describe('hung guess request', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('times out, shows an error, and unlocks the keyboard', async () => {
    mockFetchHanging(calls, () => TODAY);
    const { unmount } = render(<App />);
    try {
      await vi.advanceTimersByTimeAsync(1000);
      screen.getByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));

      // The submit key shows the sending state while the guess is in flight.
      expect(screen.getByLabelText('ثبت حدس').textContent).toBe('…');

      // Past the 60s guess timeout the request aborts and the app recovers.
      await vi.advanceTimersByTimeAsync(61_000);
      expect(
        screen.getByText('خطا در ارسال حدس — دوباره تلاش کنید'),
      ).toBeTruthy();
      expect(
        (screen.getByLabelText('ثبت حدس') as HTMLButtonElement).disabled,
      ).toBe(false);

      // Delete works again: the last letter comes off the row.
      fireEvent.click(screen.getByLabelText('پاک کردن حرف'));
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      expect(rows[0]?.textContent).toBe('مدرس');
      expect(calls.filter((c) => c.url.endsWith('/api/guess'))).toHaveLength(1);
    } finally {
      unmount();
    }
  });

  it('shows a guess that landed even though its response was lost', async () => {
    let guessStarted = false;
    const landedState = {
      date: '2026-12-04',
      wordLength: 5,
      maxAttempts: 6,
      guesses: [
        {
          guess: 'مدرسه',
          colors: ['absent', 'absent', 'absent', 'absent', 'absent'],
        },
      ],
      status: 'playing',
      hintsUsed: 0,
    };
    mockFetchHanging(calls, () => {
      if (!guessStarted) return TODAY;
      return { ...TODAY, played: true, state: landedState };
    });
    // Flip the flag when the guess request is made.
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).endsWith('/api/guess')) guessStarted = true;
      return (origFetch as (...args: unknown[]) => Promise<Response>)(
        input,
        init,
      );
    }) as typeof fetch;

    const { unmount } = render(<App />);
    try {
      await vi.advanceTimersByTimeAsync(1000);
      screen.getByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));
      await vi.advanceTimersByTimeAsync(61_000);

      // No error toast: the re-sync found the guess on the server.
      expect(
        screen.queryByText('خطا در ارسال حدس — دوباره تلاش کنید'),
      ).toBeNull();
      // The submitted row is shown with its colors; the current row is empty.
      expect(document.querySelectorAll('.tile-absent')).toHaveLength(5);
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      expect(rows[0]?.textContent).toBe('مدرسه');
      expect(rows[1]?.textContent).toBe('');
    } finally {
      unmount();
    }
  });
});
