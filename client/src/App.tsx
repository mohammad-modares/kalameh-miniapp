import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { api, ApiError } from './api';
import type { HintResponse } from './api';
import Board from './components/Board';
import EndScreen from './components/EndScreen';
import HowTo from './components/HowTo';
import Keyboard from './components/Keyboard';
import Leaderboard from './components/Leaderboard';
import StatsBar from './components/StatsBar';
import ThemePicker from './components/ThemePicker';
import { fmt, persistLanguage, resolveInitialLanguage, STRINGS } from './i18n';
import { formatDate, toDigits } from './lib/format';
import {
  buildShareGrid,
  isValidWord,
  lettersFor,
  mergeLetterStates,
  normalizeWord,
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
import { KEYBOARD_ROWS } from '../../src/shared/keyboards.js';
import {
  isSupportedLanguage,
  languageDef,
  type LanguageCode,
} from '../../src/shared/languages.js';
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

/** Languages the how-to overlay has been dismissed for (one entry per lang). */
const HOWTO_STORAGE_KEY = 'kalameh:howto:v1';

function readHowtoDismissed(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(HOWTO_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, boolean>;
  } catch {
    return {};
  }
}

interface StoredDraft {
  date: string;
  /** Language the draft was typed in; absent for drafts stored before i18n. */
  lang?: LanguageCode;
  slots: Array<string | null>;
}

function readStoredDraft(): StoredDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const {
      date,
      lang,
      slots,
    } = parsed as { date?: unknown; lang?: unknown; slots?: unknown };
    if (typeof date !== 'string' || !Array.isArray(slots)) return null;
    const draftLang: LanguageCode | undefined =
      typeof lang === 'string' && isSupportedLanguage(lang) ? lang : undefined;
    const letters = lettersFor(draftLang ?? 'fa');
    if (
      !slots.every(
        (s) => s === null || (typeof s === 'string' && letters.includes(s)),
      )
    ) {
      return null;
    }
    return { date, lang: draftLang, slots: slots as Array<string | null> };
  } catch {
    return null;
  }
}

function persistDraft(
  date: string,
  slots: Array<string | null>,
  lang: LanguageCode,
): void {
  try {
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ date, lang, slots }),
    );
  } catch {
    /* Storage unavailable — the draft just won't survive a reload. */
  }
}

/**
 * Reconcile a stored draft with the server state for today: restore it
 * into the current row while it is still playable, discard it when the
 * date moved on, the language changed, the game is over, the word is
 * already submitted (e.g. the guess landed but its response was lost),
 * or the stored shape is off. The draft word is normalized before the
 * submitted check because the server stores the canonical form.
 */
function slotsForToday(
  date: string,
  wordLength: number,
  status: GameState['status'],
  guesses: Array<{ guess: string }>,
  lang: LanguageCode,
): Array<string | null> {
  const empty = emptySlots(wordLength);
  if (status !== 'playing') return empty;
  const draft = readStoredDraft();
  if (!draft || draft.date !== date) return empty;
  if (draft.lang && draft.lang !== lang) return empty;
  if (draft.slots.length !== wordLength) return empty;
  if (!draft.slots.some((s) => s !== null)) return empty;
  const draftWord = draft.slots.map((s) => s ?? '').join('');
  if (
    guesses.some((g) => g.guess === normalizeWord(draftWord, lang))
  ) {
    return empty;
  }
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
  const [lang, setLang] = useState<LanguageCode>(resolveInitialLanguage);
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
  const [howtoOpen, setHowtoOpen] = useState(false);
  /** A guess send failed (timeout/network) and the word did not land: offer a visible retry. */
  const [retryAvailable, setRetryAvailable] = useState(false);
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

  const s = STRINGS[lang];
  const langDef = languageDef(lang);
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

  const refreshStats = useCallback(async (forLang: LanguageCode) => {
    try {
      setStats(await api.stats(forLang));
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

  const applyToday = useCallback(
    (res: TodayResponse, forLang: LanguageCode) => {
      setToday(res);
      // A fresh server state supersedes a failed send: no retry pending.
      setRetryAvailable(false);
      setNextWordAt(Date.now() + res.nextWordInMs);
      if (res.state) {
        setGame(res.state);
        setSlots(
          slotsForToday(
            res.date,
            res.state.wordLength,
            res.state.status,
            res.state.guesses,
            forLang,
          ),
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
        setSlots(slotsForToday(res.date, res.wordLength, 'playing', [], forLang));
        setLetterStates({});
      }
      setHint(null);
    },
    [],
  );

  const loadAll = useCallback(
    async (forLang: LanguageCode) => {
      setLoading(true);
      setLoadError(null);
      try {
        applyToday(await api.today(forLang, LOAD_TIMEOUT_MS), forLang);
        hasLoadedRef.current = true;
        void refreshStats(forLang);
        void refreshThemes();
        if (showGroup) void refreshLeaderboard();
      } catch (err) {
        const strings = STRINGS[forLang];
        setLoadError(
          err instanceof ApiError && err.code === 'network'
            ? strings.loadErrorNetwork
            : strings.loadErrorGeneric,
        );
      } finally {
        setLoading(false);
      }
    },
    [applyToday, refreshLeaderboard, refreshStats, refreshThemes, showGroup],
  );

  // First load, and a reload whenever the language changes: the daily
  // word, dictionary and stats are all per language.
  useEffect(() => {
    initTelegramApp();
    void loadAll(lang);
  }, [loadAll, lang]);

  const changeLanguage = useCallback(
    (next: LanguageCode) => {
      if (next === lang) return;
      persistLanguage(next);
      setLang(next);
    },
    [lang],
  );

  const dismissHowto = useCallback(() => {
    setHowtoOpen(false);
    try {
      const dismissed = readHowtoDismissed();
      dismissed[lang] = true;
      localStorage.setItem(HOWTO_STORAGE_KEY, JSON.stringify(dismissed));
    } catch {
      /* Storage unavailable — the overlay just shows again next visit. */
    }
  }, [lang]);

  // First visit per language: show the how-to overlay once the game
  // has loaded, until the user dismisses it for that language.
  useEffect(() => {
    if (loading || loadError || !game) return;
    if (!readHowtoDismissed()[lang]) setHowtoOpen(true);
  }, [loading, loadError, game, lang]);

  // Persist the in-progress draft so a reload restores it; applyToday
  // reconciles it with the server state on the next load.
  useEffect(() => {
    if (!game || !today) return;
    persistDraft(today.date, slots, lang);
  }, [game, slots, today, lang]);

  // Telegram often resumes the Mini App without reloading the page (same
  // WebView, stale React state). Re-sync silently when the app becomes
  // visible again so a landed guess, a new day, or a cleared draft shows
  // up instead of the stale board.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !hasLoadedRef.current) return;
      void (async () => {
        try {
          applyToday(await api.today(lang, RESYNC_TIMEOUT_MS), lang);
          void refreshStats(lang);
        } catch {
          /* Best-effort; the board keeps its current state. */
        }
      })();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [applyToday, refreshStats, lang]);

  // ---- Guess flow ----

  const submitGuess = useCallback(async () => {
    if (!game || game.status !== 'playing' || busy) return;
    setRetryAvailable(false);
    const word = slots.map((s) => s ?? '').join('');
    if (!isValidWord(word, lang, wordLength)) {
      showToast(fmt(s.lengthToast, { n: toDigits(wordLength, lang) }));
      triggerShake();
      return;
    }
    setBusy(true);
    try {
      const res = await api.guess(word, lang);
      setGame(res.state);
      setLetterStates((prev) => mergeLetterStates(prev, word, res.colors));
      setSlots(emptySlots(wordLength));
      setHint(null);
      if (res.state.status === 'won') {
        hapticNotification('success');
        showToast(s.wonToast);
        void refreshStats(lang);
        if (showGroup) void refreshLeaderboard();
      } else if (res.state.status === 'lost') {
        hapticNotification('error');
        showToast(s.lostToast);
        void refreshStats(lang);
        if (showGroup) void refreshLeaderboard();
      } else {
        hapticImpact('light');
        // An all-absent guess is correct feedback, but five gray tiles
        // read as "nothing happened" — say so explicitly.
        if (res.colors.every((c) => c === 'absent')) {
          showToast(s.allAbsentToast);
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'not_in_dictionary') {
        showToast(s.notInDictionary);
        triggerShake();
        hapticNotification('warning');
      } else if (err instanceof ApiError && err.code === 'duplicate_guess') {
        // The word is already recorded server-side (e.g. the first
        // submit landed but its response was lost). Re-sync so the
        // original evaluation shows up instead of burning an attempt.
        try {
          const res = await api.today(lang, RESYNC_TIMEOUT_MS);
          if (res.state) applyToday(res, lang);
        } catch {
          /* Best-effort; the toast below still applies. */
        }
        showToast(s.duplicateToast);
      } else {
        // The outcome is unknown (timeout / network): the guess may still
        // have reached the server. Re-sync before telling the user to
        // retry, so a landed guess shows up instead of being submitted
        // a second time and burning an extra attempt.
        let landed = false;
        try {
          // Bounded: an unbounded re-sync could lock the keyboard
          // forever the same way the guess itself used to.
          const res = await api.today(lang, RESYNC_TIMEOUT_MS);
          // The server stores the canonical form; compare normalized.
          landed =
            res.state?.guesses.some(
              (g) => g.guess === normalizeWord(word, lang),
            ) ?? false;
          if (landed && res.state) {
            applyToday(res, lang);
            void refreshStats(lang);
            if (showGroup) void refreshLeaderboard();
            if (res.state.status === 'won') {
              hapticNotification('success');
              showToast(s.wonToast);
            } else if (res.state.status === 'lost') {
              hapticNotification('error');
              showToast(s.lostToast);
            }
          }
        } catch {
          /* Re-sync is best-effort; the error toast below still applies. */
        }
        if (!landed) {
          showToast(s.sendError);
          // The word is still in the row: offer a visible retry instead
          // of leaving the user with only a toast.
          setRetryAvailable(true);
        }
      }
    } finally {
      setBusy(false);
    }
  }, [applyToday, busy, game, lang, refreshLeaderboard, refreshStats, s, showGroup, showToast, slots, triggerShake, wordLength]);

  const onLetter = useCallback(
    (letter: string) => {
      if (!game || game.status !== 'playing' || busy) return;
      // The word changed: a pending retry for the old send no longer applies.
      setRetryAvailable(false);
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
    // The word changed: a pending retry for the old send no longer applies.
    setRetryAvailable(false);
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
      } else if (lettersFor(lang).includes(e.key)) {
        onLetter(e.key);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onBackspace, onLetter, submitGuess, lang]);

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
        showToast(s.starsOnly);
        return false;
      }
      const key = themeIdArg ? `${product}:${themeIdArg}` : product;
      setPurchasing(key);
      try {
        const { invoiceLink } = await api.purchase(product, themeIdArg);
        const paid = await waitForInvoice(invoiceLink);
        if (!paid) {
          showToast(s.paymentIncomplete);
          return false;
        }
        hapticNotification('success');
        if (product === 'hint') {
          try {
            applyHint(await api.hint());
            showToast(s.hintRevealed);
          } catch {
            showToast(s.hintUnavailable);
          }
        } else if (product === 'streak_restore') {
          try {
            await api.streakRestore();
            await refreshStats(lang);
            showToast(s.streakRestored);
          } catch {
            showToast(s.streakRestoreFailed);
          }
        } else if (product === 'theme' && themeIdArg) {
          await refreshThemes();
          applyTheme(themeIdArg);
          showToast(s.themeActivated);
        }
        return true;
      } catch (err) {
        showToast(
          err instanceof ApiError && err.code === 'network'
            ? s.networkError
            : s.paymentError,
        );
        return false;
      } finally {
        setPurchasing(null);
      }
    },
    [applyHint, applyTheme, lang, refreshStats, refreshThemes, s, showToast, waitForInvoice],
  );

  const onHint = useCallback(async () => {
    if (!game || game.status !== 'playing' || busy) return;
    if (hint) {
      showToast(s.hintAlreadyShown);
      return;
    }
    try {
      applyHint(await api.hint());
      showToast(s.hintRevealed);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'no_hint_available') {
        // No paid hint banked — start the Stars purchase flow.
        await purchaseFlow('hint');
      } else {
        showToast(s.hintError);
      }
    }
  }, [applyHint, busy, game, hint, purchaseFlow, s, showToast]);

  const onRestoreStreak = useCallback(() => {
    void purchaseFlow('streak_restore');
  }, [purchaseFlow]);

  // ---- Share (never reveals the answer) ----

  const onShare = useCallback(async () => {
    if (!game || game.status === 'playing') return;
    const grid = buildShareGrid(game.guesses.map((g) => g.colors));
    const attempts =
      game.status === 'won'
        ? fmt(s.shareAttempts, {
            n: toDigits(game.guesses.length, lang),
            m: toDigits(game.maxAttempts, lang),
          })
        : fmt(s.shareAttempts, {
            n: '✕',
            m: toDigits(game.maxAttempts, lang),
          });
    const text =
      `${s.title}\n📅 ${formatDate(game.date, lang)}\n` +
      `${attempts}\n\n${grid}`;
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
    showToast(s.shareCopied);
    try {
      await api.share();
    } catch {
      /* Share tracking is best-effort. */
    }
  }, [game, lang, s, showToast]);

  // ---- Render ----

  const maxDist = stats
    ? Math.max(1, ...Object.values(stats.distribution))
    : 1;

  return (
    <div className="app" style={themeVars} dir={langDef.dir} lang={langDef.bcp47}>
      {!isTelegram() && (
        <div className="preview-banner">{s.previewBanner}</div>
      )}

      <header className="header">
        <button
          type="button"
          className="gear-btn"
          onClick={() => setSettingsOpen(true)}
          aria-label={s.settingsLabel}
        >
          ⚙️
        </button>
        <div className="header-title">
          <h1>{s.title}</h1>
          {today && <span className="header-date">{formatDate(today.date, lang)}</span>}
        </div>
        <button
          type="button"
          className="help-btn"
          onClick={() => setHowtoOpen(true)}
          aria-label={s.howToTitle}
        >
          ?
        </button>
      </header>

      {loading ? (
        <div className="board skeleton" aria-label={s.loadingLabel}>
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
          <button type="button" onClick={() => void loadAll(lang)}>
            {s.retry}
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
              strings={s}
              lang={lang}
            />

            <div
              className="attempt-counter"
              data-testid="attempt-counter"
              aria-live="polite"
            >
              {fmt(s.attemptCounter, {
                n: toDigits(
                  game.status === 'playing'
                    ? game.guesses.length + 1
                    : game.guesses.length,
                  lang,
                ),
                m: toDigits(maxAttempts, lang),
              })}
            </div>

            <Board
              guesses={game.guesses}
              currentSlots={slots}
              hint={hint}
              wordLength={wordLength}
              maxAttempts={maxAttempts}
              status={game.status}
              answer={game.answer}
              shake={shake}
              strings={s}
              lang={lang}
            />

            {game.status !== 'playing' && (
              <EndScreen
                status={game.status}
                streak={stats?.currentStreak ?? null}
                strings={s}
                lang={lang}
                onShare={() => void onShare()}
              />
            )}

            <div className="actions">
              <button
                type="button"
                className="action-btn hint-btn"
                onClick={() => void onHint()}
                disabled={game.status !== 'playing' || hint !== null || busy}
              >
                {purchasing === 'hint'
                  ? s.paying
                  : fmt(s.hintButton, { n: toDigits(PRICES.hint, lang) })}
              </button>
              {retryAvailable && game.status === 'playing' && (
                <button
                  type="button"
                  className="action-btn retry-btn"
                  data-testid="retry-guess"
                  onClick={() => void submitGuess()}
                >
                  {s.retry}
                </button>
              )}
            </div>

            <Keyboard
              rows={KEYBOARD_ROWS[lang]}
              strings={s}
              letterStates={letterStates}
              onLetter={onLetter}
              onEnter={() => void submitGuess()}
              onBackspace={onBackspace}
              disabled={game.status !== 'playing' || busy}
              submitting={busy}
            />

            {stats && (
              <section className="distribution" aria-label={s.distributionTitle}>
                <h2>{s.distributionTitle}</h2>
                <div className="dist-rows">
                  {[1, 2, 3, 4, 5, 6].map((n) => {
                    const count = stats.distribution[n] ?? 0;
                    const width = count > 0 ? Math.max(8, (count / maxDist) * 100) : 2;
                    return (
                      <div key={n} className="dist-row">
                        <span className="dist-label">{toDigits(n, lang)}</span>
                        <div className="dist-bar" style={{ width: `${width}%` }}>
                          {toDigits(count, lang)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {showGroup && (
              <Leaderboard data={leaderboard} loading={leaderboardLoading} strings={s} lang={lang} />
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
        strings={s}
        lang={lang}
        onLanguageChange={changeLanguage}
      />

      <HowTo
        open={howtoOpen}
        onClose={dismissHowto}
        strings={s}
        lang={lang}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
