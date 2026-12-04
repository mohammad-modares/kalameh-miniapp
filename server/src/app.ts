import express, { type NextFunction, type Request, type Response } from 'express';
import { msUntilNextWord, utcDateString, utcYesterdayString } from '../../src/shared/daily.js';
import { DEFAULT_LANGUAGE, matchLanguageCode, type LanguageCode } from '../../src/shared/languages.js';
import { THEMES, getTheme } from '../../src/shared/themes.js';
import type {
  GameState,
  GuessResponse,
  LeaderboardResponse,
  StatsResponse,
  TodayResponse,
} from '../../src/shared/types.js';
import { validateInitData, type ValidatedInitData } from './auth.js';
import { createBot } from './bot.js';
import type { Config } from './config.js';
import {
  MAX_ATTEMPTS,
  WORD_LENGTH,
  currentStreak,
  newPlay,
  nextHint,
  playToState,
  restorable,
  statsFor,
  submitGuess,
} from './game.js';
import { createStarsInvoice, priceFor, titleFor } from './payments.js';
import type { Store } from './store.js';

export interface AuthedRequest extends Request {
  auth?: ValidatedInitData;
}

const DEV_USER: ValidatedInitData = {
  user: { id: 1, firstName: 'Dev' },
  authDate: Math.floor(Date.now() / 1000),
};

function asyncHandler(
  fn: (req: AuthedRequest, res: Response) => Promise<void>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    fn(req as AuthedRequest, res).catch(next);
  };
}

export function createApp(config: Config, store: Store): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- CORS ---------------------------------------------------------------
  // The Mini App is served from a different origin than the API (Netlify
  // static hosting vs Render API server), so browsers need CORS headers.
  // The API is protected by Telegram initData HMAC, so CORS only gates
  // which browser origins may call it. CORS_ORIGINS (comma-separated)
  // restricts it; empty = allow any origin.
  const allowedOrigins = new Set(config.corsOrigins);
  app.use((req, res, next) => {
    const origin = req.header('origin');
    if (origin && (allowedOrigins.size === 0 || allowedOrigins.has(origin))) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
    }
    res.header('Access-Control-Allow-Headers', 'Content-Type, x-telegram-init-data');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  const bot = config.botToken ? createBot(config.botToken, store, config.webAppUrl) : null;

  // --- auth ---------------------------------------------------------------
  // Every mutating endpoint requires a validated initData (or the dev
  // bypass, local testing only). Read endpoints work without auth but
  // return less (no saved state).
  function auth(req: AuthedRequest): ValidatedInitData | null {
    const initData = req.header('x-telegram-init-data') ?? '';
    if (initData && config.botToken) {
      const valid = validateInitData(initData, config.botToken);
      if (valid) return valid;
    }
    if (config.devBypassAuth) return DEV_USER;
    return null;
  }

  function requireAuth(req: AuthedRequest, res: Response): ValidatedInitData | null {
    const valid = auth(req);
    if (!valid) {
      res.status(401).json({ error: 'unauthorized' });
      return null;
    }
    return valid;
  }

  function touchUser(valid: ValidatedInitData): void {
    store.upsertUser({
      id: valid.user.id,
      firstName: valid.user.firstName,
      username: valid.user.username ?? null,
    });
  }

  /**
   * Resolve the game language for a request: `?lang=` on GET endpoints,
   * `lang` in the JSON body on POST endpoints (query wins when both are
   * present). Accepts BCP-47 codes ('en', 'en-US', 'es_ES') via
   * matchLanguageCode. Unknown / unsupported / absent values silently
   * fall back to Persian ('fa') — never a 400 — so old clients that
   * never send `lang` keep working unchanged.
   */
  function resolveLang(req: AuthedRequest): LanguageCode {
    const raw =
      typeof req.query.lang === 'string'
        ? req.query.lang
        : typeof req.body?.lang === 'string'
          ? req.body.lang
          : null;
    return matchLanguageCode(raw) ?? DEFAULT_LANGUAGE;
  }

  // --- health ---------------------------------------------------------------
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // --- game ---------------------------------------------------------------
  app.get(
    '/api/today',
    asyncHandler(async (req, res) => {
      const today = utcDateString();
      const lang = resolveLang(req);
      const valid = auth(req);
      const base: TodayResponse = {
        date: today,
        lang,
        wordLength: WORD_LENGTH,
        maxAttempts: MAX_ATTEMPTS,
        played: false,
        nextWordInMs: msUntilNextWord(),
      };
      if (!valid) {
        res.json(base);
        return;
      }
      touchUser(valid);
      const play = store.getPlay(valid.user.id, today, lang);
      if (play) {
        base.played = play.guesses.length > 0 || play.finished;
        base.state = playToState(play);
      }
      res.json(base);
    }),
  );

  app.post(
    '/api/guess',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const guess = typeof req.body?.guess === 'string' ? req.body.guess : '';
      const lang = resolveLang(req);
      const result = submitGuess(
        store,
        valid.user.id,
        guess,
        valid.chatInstance ?? null,
        utcDateString(),
        lang,
      );
      if ('error' in result) {
        res.status(400).json({ error: result.error });
        return;
      }
      const body: GuessResponse = { colors: result.colors, state: result.state };
      res.json(body);
    }),
  );

  app.get(
    '/api/stats',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const body: StatsResponse = statsFor(store, valid.user.id, resolveLang(req));
      res.json(body);
    }),
  );

  app.get(
    '/api/leaderboard',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const today = utcDateString();
      const lang = resolveLang(req);
      const chatId = typeof req.query.chatId === 'string' ? req.query.chatId : null;
      const plays = store.getTodayPlays(today, chatId, lang);
      const entries = plays
        .map((p) => ({
          userId: p.userId,
          firstName: p.firstName,
          username: p.username,
          wins: p.won ? 1 : 0,
          currentStreak: currentStreak(store, p.userId, today, lang),
          todayAttempts: p.attempts,
          todayWon: p.won,
        }))
        .sort((a, b) => b.wins - a.wins || a.todayAttempts - b.todayAttempts || b.currentStreak - a.currentStreak)
        .slice(0, 10);
      const body: LeaderboardResponse = {
        chatInstance: chatId,
        entries,
        meUserId: valid.user.id,
      };
      res.json(body);
    }),
  );

  app.post(
    '/api/share',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const today = utcDateString();
      const play = store.getPlay(valid.user.id, today, resolveLang(req));
      if (!play) {
        res.status(400).json({ error: 'no_play' });
        return;
      }
      play.shared = true;
      store.savePlay(play);
      res.json({ ok: true });
    }),
  );

  // --- themes ---------------------------------------------------------------
  app.get(
    '/api/themes',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const owned = THEMES.filter(
        (t) => t.free || store.hasTheme(valid.user.id, t.id),
      ).map((t) => t.id);
      res.json({ themes: THEMES, owned });
    }),
  );

  // --- Stars ------------------------------------------------------------------
  app.post(
    '/api/purchase',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      if (!config.botToken || !bot) {
        res.status(503).json({ error: 'stars_unavailable' });
        return;
      }
      touchUser(valid);
      const product = req.body?.product as 'hint' | 'streak_restore' | 'theme' | undefined;
      const themeId = typeof req.body?.themeId === 'string' ? req.body.themeId : undefined;
      if (product !== 'hint' && product !== 'streak_restore' && product !== 'theme') {
        res.status(400).json({ error: 'invalid_product' });
        return;
      }
      if (product === 'theme') {
        const theme = getTheme(themeId ?? '');
        if (!theme || theme.id !== themeId) {
          res.status(400).json({ error: 'invalid_theme' });
          return;
        }
        if (theme.free) {
          res.status(400).json({ error: 'theme_is_free' });
          return;
        }
        if (store.hasTheme(valid.user.id, theme.id)) {
          res.status(400).json({ error: 'already_owned' });
          return;
        }
      }
      const today = utcDateString();
      const payload = product === 'hint' ? today : product === 'theme' ? (themeId ?? '') : 'restore';
      const purchaseId = store.addPurchase({
        userId: valid.user.id,
        product,
        payload,
        status: 'pending',
      });
      try {
        const invoiceLink = await createStarsInvoice(
          config.botToken,
          titleFor(product, themeId),
          `Kalameh — ${titleFor(product, themeId)}`,
          `kalameh:${purchaseId}`,
          priceFor(product, themeId),
        );
        res.json({ invoiceLink, purchaseId });
      } catch (err) {
        // No invoice link was created, so the pending row can never be paid.
        console.error('[kalameh] createInvoiceLink failed:', err);
        res.status(502).json({ error: 'invoice_failed' });
      }
    }),
  );

  app.post(
    '/api/hint',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const today = utcDateString();
      const lang = resolveLang(req);
      const purchase = store.findUnusedPurchase(valid.user.id, 'hint', today);
      if (!purchase) {
        res.status(400).json({ error: 'no_hint_available' });
        return;
      }
      let play = store.getPlay(valid.user.id, today, lang);
      if (!play) play = newPlay(valid.user.id, today, valid.chatInstance ?? null, lang);
      if (play.finished) {
        res.status(400).json({ error: 'game_over' });
        return;
      }
      const hint = nextHint(play);
      if (!hint) {
        res.status(400).json({ error: 'no_hint_available' });
        return;
      }
      store.updatePurchaseStatus(purchase.id, 'consumed');
      play.hints = [...play.hints, hint.position];
      store.savePlay(play);
      res.json({ letter: hint.letter, position: hint.position });
    }),
  );

  app.post(
    '/api/streak-restore',
    asyncHandler(async (req, res) => {
      const valid = requireAuth(req, res);
      if (!valid) return;
      touchUser(valid);
      const today = utcDateString();
      const lang = resolveLang(req);
      const purchase = store.findUnusedPurchase(valid.user.id, 'streak_restore', 'restore');
      if (!purchase) {
        res.status(400).json({ error: 'no_purchase' });
        return;
      }
      if (!restorable(store, valid.user.id, today, lang)) {
        res.status(400).json({ error: 'nothing_to_restore' });
        return;
      }
      const yesterday = utcYesterdayString(new Date(`${today}T00:00:00Z`));
      store.updatePurchase(purchase.id, { status: 'consumed', payload: `${yesterday}:${lang}` });
      res.json({ ok: true, currentStreak: currentStreak(store, valid.user.id, today, lang) });
    }),
  );

  // --- Telegram webhook (only when a bot token is configured) ----------------
  if (bot) {
    app.post(
      '/telegram/webhook',
      asyncHandler(async (req, res) => {
        if (config.webhookSecret) {
          const secret = req.header('x-telegram-bot-api-secret-token');
          if (secret !== config.webhookSecret) {
            res.sendStatus(403);
            return;
          }
        }
        await bot.handleUpdate(req.body);
        res.sendStatus(200);
      }),
    );
  }

  // --- error handler ---------------------------------------------------------
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[kalameh] error:', err);
    res.status(500).json({ error: 'internal' });
  });

  return app;
}

export type { GameState };
