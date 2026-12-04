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
      if (url.startsWith('/api/today')) payload = TODAY;
      else if (url.startsWith('/api/stats')) payload = STATS;
      else if (url.startsWith('/api/themes')) payload = THEMES;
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
    localStorage.clear();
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
 * Second debugging round (4 Dec ~22:30 Tehran): the re-test of the first
 * fix showed a "stale draft" surviving a reopen, a guess that never
 * resolved, and no "…" indicator. Root causes found: the re-test ran
 * against the pre-fix bundle (committed one minute before the test), the
 * re-sync /api/today had no timeout so a stalled re-sync could lock the
 * keyboard forever, the server accepted the same word twice, and an
 * all-absent guess (مدرسه vs تشویق) reads as "no feedback". These tests
 * cover the fixes: bounded re-sync, draft restore/reconcile/delete, the
 * duplicate-guess path, and the all-absent toast.
 */
const DRAFT_KEY = 'kalameh:draft:v1';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetchWith(
  calls: FetchCall[],
  handlers: {
    today?: () => unknown;
    guess?: (guess: string) => { status: number; body: unknown };
  },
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

const ABSENT = ['absent', 'absent', 'absent', 'absent', 'absent'];

function landedToday(guess: string) {
  return {
    ...TODAY,
    played: true,
    state: {
      date: '2026-12-04',
      wordLength: 5,
      maxAttempts: 6,
      guesses: [{ guess, colors: ABSENT }],
      status: 'playing',
      hintsUsed: 0,
    },
  };
}

describe('stale draft handling', () => {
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

  it('restores a stored draft into the current row on load', async () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ date: '2026-12-04', slots: ['م', 'د', 'ر', 'س', null] }),
    );
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      expect(rows[0]?.textContent).toBe('مدرس');
      // The restored draft is a real draft: delete works on it.
      fireEvent.click(screen.getByLabelText('پاک کردن حرف'));
      expect(rows[0]?.textContent).toBe('مدر');
    } finally {
      unmount();
    }
  });

  it('discards a draft whose word is already submitted server-side', async () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ date: '2026-12-04', slots: ['م', 'د', 'ر', 'س', 'ه'] }),
    );
    mockFetchWith(calls, { today: () => landedToday('مدرسه') });
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      // Row 1 is the submitted guess (gray, evaluated); the current row
      // is empty — the stale draft is not resurrected as a second row.
      expect(rows[0]?.textContent).toBe('مدرسه');
      expect(rows[1]?.textContent).toBe('');
      expect(document.querySelectorAll('.tile-absent')).toHaveLength(5);
    } finally {
      unmount();
    }
  });

  it('discards a draft from another day', async () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ date: '2026-12-03', slots: ['م', 'د', 'ر', 'س', null] }),
    );
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      expect(rows[0]?.textContent).toBe('');
    } finally {
      unmount();
    }
  });
});

describe('duplicate guess and all-absent feedback', () => {
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('duplicate submission re-syncs and tells the user instead of burning an attempt', async () => {
    let todayCalls = 0;
    mockFetchWith(calls, {
      today: () => (++todayCalls === 1 ? TODAY : landedToday('مدرسه')),
      guess: () => ({ status: 400, body: { error: 'duplicate_guess' } }),
    });
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));

      expect(
        await screen.findByText('این کلمه را قبلاً حدس زده‌ای'),
      ).toBeTruthy();
      // The original evaluation is shown; the current row is empty.
      expect(document.querySelectorAll('.tile-absent')).toHaveLength(5);
      const rows = screen.getByRole('grid').querySelectorAll('.board-row');
      expect(rows[0]?.textContent).toBe('مدرسه');
      expect(rows[1]?.textContent).toBe('');
      expect(calls.filter((c) => c.url.endsWith('/api/guess'))).toHaveLength(1);
    } finally {
      unmount();
    }
  });

  it('an all-absent guess says so explicitly instead of looking like no feedback', async () => {
    mockFetchWith(calls, {
      guess: (guess) => ({
        status: 200,
        body: {
          colors: ABSENT,
          state: {
            date: '2026-12-04',
            wordLength: 5,
            maxAttempts: 6,
            guesses: [{ guess, colors: ABSENT }],
            status: 'playing',
            hintsUsed: 0,
          },
        },
      }),
    });
    const { unmount } = render(<App />);
    try {
      await screen.findByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));
      expect(
        await screen.findByText('هیچ‌یک از حروف در کلمه نیست'),
      ).toBeTruthy();
      expect(document.querySelectorAll('.tile-absent')).toHaveLength(5);
    } finally {
      unmount();
    }
  });
});

describe('bounded re-sync after a hung guess', () => {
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

  it('a stalled re-sync times out and unlocks the keyboard', async () => {
    // First /api/today (initial load) succeeds; the guess and the
    // re-sync /api/today both hang and reject only when aborted.
    let todayCalls = 0;
    globalThis.fetch = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        calls.push({
          url,
          method: init?.method ?? 'GET',
          body: typeof init?.body === 'string' ? init.body : undefined,
        });
        if (url.startsWith('/api/today') && ++todayCalls === 1) {
          return jsonResponse(TODAY);
        }
        if (url.endsWith('/api/guess') || url.startsWith('/api/today')) {
          return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted', 'AbortError'));
            });
          });
        }
        if (url.startsWith('/api/stats')) return jsonResponse(STATS);
        if (url.startsWith('/api/themes')) return jsonResponse(THEMES);
        return jsonResponse({});
      },
    ) as typeof fetch;

    const { unmount } = render(<App />);
    try {
      await vi.advanceTimersByTimeAsync(1000);
      screen.getByRole('grid');
      typeWord('مدرسه');
      fireEvent.click(screen.getByLabelText('ثبت حدس'));
      expect(screen.getByLabelText('ثبت حدس').textContent).toBe('…');

      // Past the 60s guess timeout the request aborts and the re-sync
      // starts — the key must still show the sending state, not freeze
      // silently: the re-sync itself is in flight.
      await vi.advanceTimersByTimeAsync(61_000);
      expect(screen.getByLabelText('ثبت حدس').textContent).toBe('…');

      // Past the 30s re-sync timeout the app recovers with an error.
      await vi.advanceTimersByTimeAsync(31_000);
      expect(
        screen.getByText('خطا در ارسال حدس — دوباره تلاش کنید'),
      ).toBeTruthy();
      expect(
        (screen.getByLabelText('ثبت حدس') as HTMLButtonElement).disabled,
      ).toBe(false);
      expect(calls.filter((c) => c.url.endsWith('/api/guess'))).toHaveLength(1);
      expect(
        calls.filter((c) => c.url.startsWith('/api/today')),
      ).toHaveLength(2);
    } finally {
      unmount();
    }
  });
});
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
      if (url.startsWith('/api/today')) payload = todayImpl();
      else if (url.startsWith('/api/stats')) payload = STATS;
      else if (url.startsWith('/api/themes')) payload = THEMES;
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
    localStorage.clear();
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
