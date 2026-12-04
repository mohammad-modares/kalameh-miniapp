# Kalameh — server

Backend for **Kalameh — کلمه‌ی روز**, a daily Persian word game (Wordle-like)
as a Telegram Mini App, monetized with Telegram Stars.

## Stack

- Node 24 + TypeScript (strict), Express 5, grammY (Telegram bot)
- Storage: Node's built-in SQLite (`node:sqlite`), with a JSON-file fallback
  (`server/data/store.json`) if SQLite is unavailable. No external DB accounts.
- Tests: Vitest + node:test style assertions; ESLint (flat config).

## Run

```bash
cp ../../.env.example server/.env   # from the repo root; then fill in the token
npm install
npm run dev          # tsx watch, http://localhost:3000
npm test             # vitest
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run build        # tsc -> dist/
npm start            # node dist/server/src/index.js
```

Environment (see `../../.env.example` for the full list):

| Variable | Meaning |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Bot token from @BotFather. Empty = game works, Stars + bot disabled. |
| `PUBLIC_URL` | Public URL of this server (webhook + Mini App links). |
| `PORT` | Listen port (default 3000). |
| `DEV_BYPASS_AUTH` | `true` = requests without initData act as a dev user. **Local testing only, never in production.** |
| `RUN_BOT` | `false` = don't start the bot in polling mode (set this if you use a webhook). |
| `WEBAPP_URL` | Mini App URL for the /start button (defaults to `PUBLIC_URL`). |
| `REMINDER_HOUR_UTC` | Hour (UTC) the daily reminder is sent (default 6 ≈ 09:30 Tehran). |
| `WEBHOOK_SECRET` | Optional secret Telegram sends with webhook updates. |

## API

All POST bodies are JSON. The client sends the Telegram WebApp `initData`
in the `x-telegram-init-data` header on every request. Mutating endpoints
require a valid initData (or the dev bypass).

| Endpoint | Method | Auth | Description |
| --- | --- | --- | --- |
| `/health` | GET | — | `{ ok: true }` |
| `/api/today` | GET | optional | Date, word length (5), attempts (6), `played`, saved state if any, `nextWordInMs`. **Never contains the word.** |
| `/api/guess` | POST | yes | `{ guess }` → `{ colors, state }`. 400 `not_in_dictionary` / `invalid_length` / `game_over`. |
| `/api/stats` | GET | yes | Played, wins, win %, streaks, guess distribution. |
| `/api/leaderboard?chatId=` | GET | yes | Top 10 of that Telegram chat (or global when omitted). |
| `/api/share` | POST | yes | Records a completed share. |
| `/api/themes` | GET | yes | All themes + owned theme ids. |
| `/api/purchase` | POST | yes | `{ product, themeId? }` → `{ invoiceLink }` (Telegram Stars, XTR). 503 when no bot token. |
| `/api/hint` | POST | yes | Redeems a paid hint → `{ letter, position }`. |
| `/api/streak-restore` | POST | yes | Redeems a paid streak restore → `{ ok, currentStreak }`. |
| `/telegram/webhook` | POST | — | Telegram webhook (pre-checkout + successful payment + bot updates). |

## Game rules (server-side, authoritative)

- One 5-letter Persian word per UTC day, same for every player
  (FNV-1a hash of the date over the solution list).
- The answer is **never** sent to the client. The client sends a guess; the
  server returns only the color pattern. The answer is included in the game
  state only after the game is won or lost.
- Persian normalization: Arabic ي/ك → ی/ک, diacritics stripped, ZWNJ stripped.
  Guesses must be in the dictionary (`src/shared/words/`).
- 6 attempts; streaks count consecutive won days (a paid streak restore can
  repair exactly one missed day).

## Stars payments

Prices live in one place: `src/shared/pricing.ts`
(hint 5 ★, streak restore 15 ★, theme 25 ★). Flow:

1. Client calls `POST /api/purchase` → server creates a purchase row and a
   Telegram invoice link (`createInvoiceLink`, currency XTR).
2. The user pays inside Telegram; the bot answers `pre_checkout_query` and
   marks the purchase `paid` on `successful_payment`.
3. The client redeems it via `/api/hint`, `/api/streak-restore`, or the theme
   is unlocked automatically (checked in `/api/themes`).

No real payment is attempted without a bot token, and the server never sees
card details — Telegram handles the money.

## Bot

`src/bot.ts` (grammY): `/start` (Mini App button), `/help`, `/remind`
(daily-reminder opt-in/out), Stars pre-checkout + payment handlers, and the
daily-reminder sender (09:30 Tehran by default, to opted-in chats only).

`bot/index.ts` is a standalone polling runner for the same bot — use it only
if you run the bot as a separate process from the server. **Never run the
server bot and the standalone bot at the same time** (Telegram delivers each
update once; polling + webhook also conflict — set `RUN_BOT=false` when you
use a webhook).

## Layout

```
server/
  src/
    index.ts    entrypoint (HTTP + bot polling + reminder scheduler)
    app.ts      Express app + all routes
    auth.ts     Telegram initData HMAC-SHA256 validation
    bot.ts      grammY bot (commands, Stars, reminders)
    config.ts   env config
    game.ts     daily word, guesses, streaks, stats, hints
    payments.ts Stars invoice creation (Bot API, XTR)
    store.ts    Store interface + SQLite backend + JSON fallback
  tests/        vitest suites (evaluate, daily, words, auth, game)
  data/         SQLite DB / JSON store (gitignored, created at runtime)
```
