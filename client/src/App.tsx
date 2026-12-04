import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { api, ApiError } from './api';
import type { HintResponse } from './api';
import Board from './components/Board';
import Keyboard from './components/Keyboard';
import Leaderboard from './components/Leaderboard';
import StatsBar from './components/StatsBar';
import ThemePicker from './components/ThemePicker';
import { formatFaDate, toFaDigits } from './lib/format';
import {
  buildShareGrid,
  FA_LETTERS,
  isValidPersianWord,
  mergeLetterStates,
} from './lib/game-utils';
import {
  applyTelegramThemeColors,
  chatInstance,
  hapticImpact,
  hapticNotification,
  initTelegramApp,
  isGroupChat,
  isTelegram,
  tg,
} from './lib/telegram';
import { msUntilNextWord } from '../../src/shared/daily.js';
import { PRICES } from '../../src/shared/pricing.js';
import { getTheme, THEMES } from '../../src/shared/themes.js';
import type {
  GameState,
  LeaderboardResponse,
  LetterState,
  ProductId,
  StatsResponse,
  ThemeDef,
  TodayResponse,
} from '../../src/shared/types.js';

const THEME_STORAGE_KEY = 'kalameh:theme';
/** Safety net: an open invoice that never calls back stops blocking the UI. */
const INVOICE_TIMEOUT_MS = 180_000;
/** Bound for the guess re-sync: the guess itself already waited 60s. */
const RESYNC_TIMEOUT_MS = 30_000;
/** Bound for the initial load: covers a Render free-tier cold start (~50s). */
const LOAD_TIMEOUT_MS = 60_000;

/** In-progress draft, persisted so a reload restores it. */
const DRAFT_STORAGE_KEY = 'kalameh:draft:v1';

interface StoredDraft {
  date: string;
  slots: Array<string | null>;
}

function readStoredDraft(): StoredDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { date, slots } = parsed as { date?: unknown; slots?: unknown };
    if (typeof date !== 'string' || !Array.isArray(slots)) return null;
    if (
      !slots.every(
        (s) => s === null || (typeof s === 'string' && FA_LETTERS.includes(s)),
      )
    ) {
      return null;
    }
    return { date, slots: slots as Array<string | null> };
  } catch {
    return null;
  }
}

function persistDraft(date: string, slots: Array<string | null>): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ date, slots }));
  } catch {
    /* Storage unavailable — the draft just won't survive a reload. */
  }
}

/**
 * Reconcile a stored draft with the server state for today: restore it
 * into the current row while it is still playable, discard it when the
 * date moved on, the game is over, the word is already submitted (e.g.
 * the guess landed but its response was lost), or the stored shape is off.
 */
function slotsForToday(
  date: string,
  wordLength: number,
  status: GameState['status'],
  guesses: Array<{ guess: string }>,
): Array<string | null> {
  const empty = emptySlots(wordLength);
  if (status !== 'playing') return empty;
  const draft = readStoredDraft();
  if (!draft || draft.date !== date) return empty;
  if (draft.slots.length !== wordLength) return empty;
  if (!draft.slots.some((s) => s !== null)) return empty;
  const draftWord = draft.slots.map((s) => s ?? '').join('');
  if (guesses.some((g) => g.guess === draftWord)) return empty;
  return draft.slots;
}

function emptySlots(length: number): Array<string | null> {
  return Array.from({ length }, () => null);
}

function readStoredTheme(): string {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && THEMES.some((t) => t.id === stored)) return stored;
  } catch {
    /* Storage unavailable — ignore. */
  }
  return 'default';
}

export default function App(): React.ReactElement {
  const [themeId, setThemeId] = useState<string>(readStoredTheme);
  const [today, setToday] = useState<TodayResponse | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [themes, setThemes] = useState<ThemeDef[]>(THEMES);
  const [ownedThemes, setOwnedThemes] = useState<string[]>(() =>
    THEMES.filter((t) => t.free).map((t) => t.id),
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  const [slots, setSlots] = useState<Array<string | null>>(() => emptySlots(5));
  const [letterStates, setLetterStates] = useState<Record<string, LetterState>>({});
  const [hint, setHint] = useState<HintResponse | null>(null);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nextWordAt, setNextWordAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const toastTimer = useRef<number | undefined>(undefined);
  const shakeTimer = useRef<number | undefined>(undefined);
  /** Set once the first load succeeds; gates the visibility re-sync. */
  const hasLoadedRef = useRef(false);
  const showGroup = useMemo(() => isGroupChat(), []);

  const activeTheme = useMemo(() => getTheme(themeId), [themeId]);
  const wordLength = game?.wordLength ?? 5;
  const maxAttempts = game?.maxAttempts ?? 6;
  const lockedPos = hint ? hint.position : -1;
  const countdownMs = nextWordAt !== null ? nextWordAt - now : msUntilNextWord(new Date(now));

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(false), 600);
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(shakeTimer.current);
    };
  }, []);

  // Countdown tick.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Apply the active theme to Telegram chrome + CSS variables.
  useEffect(() => {
    applyTelegramThemeColors(activeTheme.colors.background);
  }, [activeTheme]);

  const themeVars = useMemo(
    () =>
      ({
        '--bg': activeTheme.colors.background,
        '--surface': activeTheme.colors.surface,
        '--text': activeTheme.colors.text,
        '--muted': activeTheme.colors.muted,
        '--accent': activeTheme.colors.accent,
        '--correct': activeTheme.colors.correct,
        '--present': activeTheme.colors.present,
        '--absent': activeTheme.colors.absent,
        '--key-bg': activeTheme.colors.keyBg,
        '--key-text': activeTheme.colors.keyText,
      }) as CSSProperties,
    [activeTheme],
  );

  const applyTheme = useCallback((id: string) => {
    setThemeId(id);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, id);
    } catch {
      /* Storage unavailable — ignore. */
    }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      setStats(await api.stats());
    } catch {
      /* Stats are best-effort; the board still works without them. */
    }
  }, []);

  const refreshThemes = useCallback(async () => {
    try {
      const res = await api.themes();
      setThemes(res.themes);
      setOwnedThemes(res.owned);
      // A stored paid theme the user no longer owns falls back to default.
      setThemeId((current) => {
        const def = res.themes.find((t) => t.id === current);
        if (def && !def.free && !res.owned.includes(current)) return 'default';
        return current;
      });
    } catch {
      /* Keep the built-in theme list; free themes still apply locally. */
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      setLeaderboard(await api.leaderboard(chatInstance()));
    } catch {
      /* Leaderboard is best-effort. */
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const applyToday = useCallback((res: TodayResponse) => {
    setToday(res);
    setNextWordAt(Date.now() + res.nextWordInMs);
    if (res.state) {
      setGame(res.state);
      setSlots(
        slotsForToday(res.date, res.state.wordLength, res.state.status, res.state.guesses),
      );
      let merged: Record<string, LetterState> = {};
      for (const g of res.state.guesses) {
        merged = mergeLetterStates(merged, g.guess, g.colors);
      }
      setLetterStates(merged);
    } else {
      setGame({
        date: res.date,
        wordLength: res.wordLength,
        maxAttempts: res.maxAttempts,
        guesses: [],
        status: 'playing',
        hintsUsed: 0,
      });
      setSlots(slotsForToday(res.date, res.wordLength, 'playing', []));
      setLetterStates({});
    }
    setHint(null);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      applyToday(await api.today(LOAD_TIMEOUT_MS));
      hasLoadedRef.current = true;
      void refreshStats();
      void refreshThemes();
      if (showGroup) void refreshLeaderboard();
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.code === 'network'
          ? 'به سرور وصل نشد — اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.'
          : 'خطا در بارگذاری بازی — دوباره تلاش کنید.',
      );
    } finally {
      setLoading(false);
    }
  }, [applyToday, refreshLeaderboard, refreshStats, refreshThemes, showGroup]);

  useEffect(() => {
    initTelegramApp();
    void loadAll();
  }, [loadAll]);

  // Persist the in-progress draft so a reload restores it; applyToday
  // reconciles it with the server state on the next load.
  useEffect(() => {
    if (!game || !today) return;
    persistDraft(today.date, slots);
  }, [game, slots, today]);

  // Telegram often resumes the Mini App without reloading the page (same
  // WebView, stale React state). Re-sync silently when the app becomes
  // visible again so a landed guess, a new day, or a cleared draft shows
  // up instead of the stale board.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !hasLoadedRef.current) return;
      void (async () => {
        try {
          applyToday(await api.today(RESYNC_TIMEOUT_MS));
          void refreshStats();
        } catch {
          /* Best-effort; the board keeps its current state. */
        }
      })();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [applyToday, refreshStats]);

  // ---- Guess flow ----

  const submitGuess = useCallback(async () => {
    if (!game || game.status !== 'playing' || busy) return;
    const word = slots.map((s) => s ?? '').join('');
    if (!isValidPersianWord(word, wordLength)) {
      showToast(`کلمه باید ${toFaDigits(wordLength)} حرف باشد`);
      triggerShake();
      return;
    }
    setBusy(true);
    try {
      const res = await api.guess(word);
      setGame(res.state);
      setLetterStates((prev) => mergeLetterStates(prev, word, res.colors));
      setSlots(emptySlots(wordLength));
      setHint(null);
      if (res.state.status === 'won') {
        hapticNotification('success');
        showToast('🎉 آفرین! حدس زدی');
        void refreshStats();
        if (showGroup) void refreshLeaderboard();
      } else if (res.state.status === 'lost') {
        hapticNotification('error');
        showToast('این بار نشد — فردا دوباره تلاش کن');
        void refreshStats();
        if (showGroup) void refreshLeaderboard();
      } else {
        hapticImpact('light');
        // An all-absent guess is correct feedback, but five gray tiles
        // read as "nothing happened" — say so explicitly.
        if (res.colors.every((c) => c === 'absent')) {
          showToast('هیچ‌یک از حروف در کلمه نیست');
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'not_in_dictionary') {
        showToast('این کلمه در فرهنگ لغت نیست');
        triggerShake();
        hapticNotification('warning');
      } else if (err instanceof ApiError && err.code === 'duplicate_guess') {
        // The word is already recorded server-side (e.g. the first
        // submit landed but its response was lost). Re-sync so the
        // original evaluation shows up instead of burning an attempt.
        try {
          const res = await api.today(RESYNC_TIMEOUT_MS);
          if (res.state) applyToday(res);
        } catch {
          /* Best-effort; the toast below still applies. */
        }
        showToast('این کلمه را قبلاً حدس زده‌ای');
      } else {
        // The outcome is unknown (timeout / network): the guess may still
        // have reached the server. Re-sync before telling the user to
        // retry, so a landed guess shows up instead of being submitted
        // a second time and burning an extra attempt.
        let landed = false;
        try {
          // Bounded: an unbounded re-sync could lock the keyboard
          // forever the same way the guess itself used to.
          const res = await api.today(RESYNC_TIMEOUT_MS);
          landed = res.state?.guesses.some((g) => g.guess === word) ?? false;
          if (landed && res.state) {
            applyToday(res);
            void refreshStats();
            if (showGroup) void refreshLeaderboard();
            if (res.state.status === 'won') {
              hapticNotification('success');
              showToast('🎉 آفرین! حدس زدی');
            } else if (res.state.status === 'lost') {
              hapticNotification('error');
              showToast('این بار نشد — فردا دوباره تلاش کن');
            }
          }
        } catch {
          /* Re-sync is best-effort; the error toast below still applies. */
        }
        if (!landed) showToast('خطا در ارسال حدس — دوباره تلاش کنید');
      }
    } finally {
      setBusy(false);
    }
  }, [applyToday, busy, game, refreshLeaderboard, refreshStats, showGroup, showToast, slots, triggerShake, wordLength]);

  const onLetter = useCallback(
    (letter: string) => {
      if (!game || game.status !== 'playing' || busy) return;
      setSlots((prev) => {
        const idx = prev.findIndex((s, i) => s === null && i !== lockedPos);
        if (idx === -1) return prev;
        const next = [...prev];
        next[idx] = letter;
        return next;
      });
      hapticImpact('light');
    },
    [busy, game, lockedPos],
  );

  const onBackspace = useCallback(() => {
    if (!game || game.status !== 'playing' || busy) return;
    setSlots((prev) => {
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i] !== null && i !== lockedPos) {
          const next = [...prev];
          next[i] = null;
          return next;
        }
      }
      return prev;
    });
  }, [busy, game, lockedPos]);

  // Physical keyboard (dev preview on desktop; harmless on mobile).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        void submitGuess();
      } else if (e.key === 'Backspace') {
        onBackspace();
      } else if (FA_LETTERS.includes(e.key)) {
        onLetter(e.key);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onBackspace, onLetter, submitGuess]);

  // ---- Stars purchases (hint / streak restore / theme) ----

  const waitForInvoice = useCallback((invoiceLink: string): Promise<boolean> => {
    return new Promise((resolve) => {
      let done = false;
      const timer = window.setTimeout(() => {
        if (!done) {
          done = true;
          resolve(false);
        }
      }, INVOICE_TIMEOUT_MS);
      try {
        tg.openInvoice(invoiceLink, (status) => {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          resolve(status === 'paid');
        });
      } catch {
        if (!done) {
          done = true;
          window.clearTimeout(timer);
          resolve(false);
        }
      }
    });
  }, []);

  const applyHint = useCallback((h: HintResponse) => {
    setHint(h);
    setSlots((prev) => {
      if (h.position < 0 || h.position >= prev.length) return prev;
      const next = [...prev];
      next[h.position] = h.letter;
      return next;
    });
    hapticImpact('medium');
  }, []);

  const purchaseFlow = useCallback(
    async (product: ProductId, themeIdArg?: string): Promise<boolean> => {
      if (!isTelegram()) {
        showToast('پرداخت با ستاره فقط داخل تلگرام ممکن است');
        return false;
      }
      const key = themeIdArg ? `${product}:${themeIdArg}` : product;
      setPurchasing(key);
      try {
        const { invoiceLink } = await api.purchase(product, themeIdArg);
        const paid = await waitForInvoice(invoiceLink);
        if (!paid) {
          showToast('پرداخت کامل نشد');
          return false;
        }
        hapticNotification('success');
        if (product === 'hint') {
          try {
            applyHint(await api.hint());
            showToast('💡 یک حرف آشکار شد');
          } catch {
            showToast('راهنما در دسترس نیست — دوباره تلاش کنید');
          }
        } else if (product === 'streak_restore') {
          try {
            await api.streakRestore();
            await refreshStats();
            showToast('🔥 رکورد شما بازگردانده شد');
          } catch {
            showToast('بازگردانی رکورد انجام نشد');
          }
        } else if (product === 'theme' && themeIdArg) {
          await refreshThemes();
          applyTheme(themeIdArg);
          showToast('🎨 تم فعال شد');
        }
        return true;
      } catch (err) {
        showToast(
          err instanceof ApiError && err.code === 'network'
            ? 'خطا در اتصال به سرور'
            : 'خطا در ایجاد پرداخت',
        );
        return false;
      } finally {
        setPurchasing(null);
      }
    },
    [applyHint, applyTheme, refreshStats, refreshThemes, showToast, waitForInvoice],
  );

  const onHint = useCallback(async () => {
    if (!game || game.status !== 'playing' || busy) return;
    if (hint) {
      showToast('راهنما قبلاً نمایش داده شده است');
      return;
    }
    try {
      applyHint(await api.hint());
      showToast('💡 یک حرف آشکار شد');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'no_hint_available') {
        // No paid hint banked — start the Stars purchase flow.
        await purchaseFlow('hint');
      } else {
        showToast('خطا در دریافت راهنما — دوباره تلاش کنید');
      }
    }
  }, [applyHint, busy, game, hint, purchaseFlow, showToast]);

  const onRestoreStreak = useCallback(() => {
    void purchaseFlow('streak_restore');
  }, [purchaseFlow]);

  // ---- Share (never reveals the answer) ----

  const onShare = useCallback(async () => {
    if (!game || game.status === 'playing') return;
    const grid = buildShareGrid(game.guesses.map((g) => g.colors));
    const attempts =
      game.status === 'won' ? toFaDigits(game.guesses.length) : '✕';
    const text =
      `کلمه‌ی روز\n📅 ${formatFaDate(game.date)}\n` +
      `${attempts} از ${toFaDigits(game.maxAttempts)}\n\n${grid}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* Clipboard unavailable — the text is still shown in the toast. */
      }
      ta.remove();
    }
    showToast('متن اشتراک‌گذاری کپی شد 📋');
    try {
      await api.share();
    } catch {
      /* Share tracking is best-effort. */
    }
  }, [game, showToast]);

  // ---- Render ----

  const maxDist = stats
    ? Math.max(1, ...Object.values(stats.distribution))
    : 1;

  return (
    <div className="app" style={themeVars}>
      {!isTelegram() && (
        <div className="preview-banner">
          خارج از تلگرام — حالت پیش‌نمایش؛ برای بازی کامل، از داخل تلگرام باز کنید.
        </div>
      )}

      <header className="header">
        <button
          type="button"
          className="gear-btn"
          onClick={() => setSettingsOpen(true)}
          aria-label="تنظیمات و تم‌ها"
        >
          ⚙️
        </button>
        <div className="header-title">
          <h1>کلمه‌ی روز</h1>
          {today && <span className="header-date">{formatFaDate(today.date)}</span>}
        </div>
        <span className="header-spacer" aria-hidden="true" />
      </header>

      {loading ? (
        <div className="board skeleton" aria-label="در حال بارگذاری">
          {Array.from({ length: 6 }, (_, r) => (
            <div key={r} className="board-row">
              {Array.from({ length: 5 }, (_, c) => (
                <div key={c} className="tile tile-skeleton" />
              ))}
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="error-panel" role="alert">
          <p>{loadError}</p>
          <button type="button" onClick={() => void loadAll()}>
            تلاش دوباره
          </button>
        </div>
      ) : (
        game && (
          <>
            <StatsBar
              stats={stats}
              countdownMs={countdownMs}
              onRestoreStreak={onRestoreStreak}
              restoring={purchasing === 'streak_restore'}
            />

            <Board
              guesses={game.guesses}
              currentSlots={slots}
              hint={hint}
              wordLength={wordLength}
              maxAttempts={maxAttempts}
              status={game.status}
              answer={game.answer}
              shake={shake}
            />

            <div className="actions">
              <button
                type="button"
                className="action-btn hint-btn"
                onClick={() => void onHint()}
                disabled={game.status !== 'playing' || hint !== null || busy}
              >
                {purchasing === 'hint'
                  ? 'در حال پرداخت…'
                  : `💡 راهنما — ${toFaDigits(PRICES.hint)} ستاره`}
              </button>
              {game.status !== 'playing' && (
                <button type="button" className="action-btn share-btn" onClick={() => void onShare()}>
                  📤 اشتراک‌گذاری نتیجه
                </button>
              )}
            </div>

            <Keyboard
              letterStates={letterStates}
              onLetter={onLetter}
              onEnter={() => void submitGuess()}
              onBackspace={onBackspace}
              disabled={game.status !== 'playing' || busy}
              submitting={busy}
            />

            {stats && (
              <section className="distribution" aria-label="توزیع بردها">
                <h2>توزیع بردها</h2>
                <div className="dist-rows">
                  {[1, 2, 3, 4, 5, 6].map((n) => {
                    const count = stats.distribution[n] ?? 0;
                    const width = count > 0 ? Math.max(8, (count / maxDist) * 100) : 2;
                    return (
                      <div key={n} className="dist-row">
                        <span className="dist-label">{toFaDigits(n)}</span>
                        <div className="dist-bar" style={{ width: `${width}%` }}>
                          {toFaDigits(count)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {showGroup && (
              <Leaderboard data={leaderboard} loading={leaderboardLoading} />
            )}
          </>
        )
      )}

      <ThemePicker
        open={settingsOpen}
        themes={themes}
        owned={ownedThemes}
        activeId={themeId}
        purchasingId={
          purchasing && purchasing.startsWith('theme:')
            ? purchasing.slice('theme:'.length)
            : null
        }
        onApply={applyTheme}
        onPurchase={(id) => void purchaseFlow('theme', id)}
        onClose={() => setSettingsOpen(false)}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
