# Kalameh — کلمه‌ی روز

A Telegram Mini App daily word game (Wordle-like) in **Persian**, monetized with
Telegram Stars. One 5-letter Persian word a day, same for every player, 6 attempts,
group leaderboards, streaks, and shareable result grids.

> **MVP status (4 Dec 2026):** week-1 core is built and verified. The server and
> client both build clean, all 36 server tests pass, and the game flow was
> verified end-to-end over HTTP. The bot is **not yet created** and nothing is
> deployed — see [Getting it live](#getting-it-live) for the user-side steps.

## How it plays

- Every day (UTC date) one word is picked deterministically from a curated list
  of **352 common 5-letter Persian words**. The same word for every player.
- 6 attempts. Each guess gets per-letter feedback: 🟩 correct place, 🟨 in the
  word but wrong place, ⬜ not in the word — standard Wordle evaluation with
  correct duplicate-letter handling (a letter guessed twice when the answer has
  it once colours only one tile; green first, then yellow, left to right).
- **Anti-cheat:** the answer is never sent to the client. The client sends a
  guess; the server evaluates it and returns only the colour pattern.
- Persian input is normalized everywhere: Arabic ي/ك → Persian ی/ک, diacritics
  (tashkeel) stripped, guesses rejected if not in the dictionary.
- Streaks (current + max), games played, win %, per-day leaderboard for the
  group the app was opened from, and a share button that produces a
  coloured-square grid + attempt count + date — **without revealing the word**.

## Monetization (Telegram Stars)

All three paid items are implemented end-to-end (server endpoints + client
buttons), gated behind the bot token. **No real payment has ever been attempted.**

| Item | Price | What it does |
| --- | --- | --- |
| Hint | 5 ⭐ | Reveals one unrevealed letter of today's word, locked into the current row |
| Streak restore | 15 ⭐ | Restores a lost streak (only when current streak is 0 and max > 0) |
| Theme pack | 25 ⭐ | Unlocks a paid theme (forest / sunset / midnight; default / light / ocean are free) |

Prices live in one place: `src/shared/pricing.ts`. Payments use Telegram Bot API
invoices in XTR currency (`createInvoiceLink` / `answerPreCheckoutQuery`) in
`server/src/payments.ts` and `server/src/bot.ts`. Stars only work once the bot
exists and the token is set.

## Project structure

```
kalameh-miniapp/
├── src/shared/            # Code shared by client and server (no Node/DOM deps)
│   ├── words/fa.ts        # Persian word lists (solutions + extra guesses)
│   ├── words/index.ts     # Registry — adding a language = one file + one line
│   ├── evaluate.ts        # Wordle evaluation, share grid
│   ├── daily.ts           # Date-seeded daily word (FNV-1a)
│   ├── normalize.ts       # Persian normalization + validation
│   ├── pricing.ts         # Stars prices (single source of truth)
│   └── themes.ts          # Theme definitions
├── client/                # React 19 + TypeScript + Vite Telegram Mini App
│   └── src/               # App, Board, on-screen Persian keyboard, stats,
│                          # themes, leaderboard, share, countdown
├── server/                # Node + TypeScript + Express 5 + grammY
│   └── src/               # config, auth (initData HMAC), store (SQLite/JSON),
│                          # game logic, payments, bot, HTTP routes
├── bot/                   # Standalone bot runner (grammY) — /start, /help,
│                          # daily reminders. Never run together with the server bot.
└── .env.example           # Placeholder config — copy to server/.env
```

## Word lists (Persian, fa)

- **Solutions: 352** common, unambiguous 5-letter Persian words.
- **Extra guesses: 108** additional valid common words (solutions + extras =
  the guess dictionary).
- **Total: 460 words.** Every word is validated programmatically: exactly 5
  Persian letters after normalization, no duplicates, no Arabic-script variants,
  no proper nouns, no ambiguous spellings.
- Known gap: the original target was ~1000+ guess words. The Persian
  5-letter common-word space is small and the list was curated by hand, so it
  stopped at 460. **Adding words is trivial: one line each in
  `src/shared/words/fa.ts`** — the tests enforce validity, so a bad entry fails
  loudly instead of shipping. A native speaker can grow the list in an afternoon.
- Adding a language later (Turkish `tr`, Arabic `ar`): create
  `src/shared/words/<lang>.ts` in the same shape and add one line to the
  registry in `src/shared/words/index.ts`.

## Server API

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/health` | `{"ok":true}` |
| GET | `/api/today` | date, word length, whether already played — **never the word** |
| POST | `/api/guess` | initData-validated; body `{guess}`; returns colours + game state |
| GET | `/api/stats` | streak, games played, win %, distribution |
| GET | `/api/leaderboard?chatId=` | top players of that Telegram chat |
| POST | `/api/share` | records a completed share |
| GET | `/api/themes` | all themes + which the player owns |
| POST | `/api/hint` | reveal one unrevealed letter (paid → see purchase flow) |
| POST | `/api/streak-restore` | restore a lost streak (paid) |
| POST | `/api/purchase` | create a Stars invoice link for a product |
| POST | `/api/remind` | opt in/out of the daily reminder |

Auth: every mutating endpoint requires the `x-telegram-init-data` header.
initData is validated with HMAC-SHA256 per Telegram's documented algorithm
(secret = HMAC-SHA256(bot_token, `"WebAppData"`), sorted `data_check_string`,
24h staleness rejection). For local testing only, `DEV_BYPASS_AUTH=true`
accepts a fixed dev user — **never enable it in production**.

Storage: Node's built-in SQLite (`node:sqlite`) with a JSON-file fallback
under `server/data/` (gitignored). Tables: users, plays, purchases, reminders.

## Development

Prerequisites: Node ≥ 24.

```bash
# Server (port 3000)
cd server
npm install
cp ../.env.example .env   # fill in TELEGRAM_BOT_TOKEN when you have a bot
npm run dev               # tsx watch

# Client (port 5173, proxies /api → localhost:3000)
cd client
npm install
npm run dev
```

Verification (all must pass, and do):

```bash
cd server && npm test && npm run typecheck && npm run lint && npm run build
cd ../client && npm run typecheck && npm run lint && npm run build
```

Tests (vitest, `server/tests/`): Wordle evaluation incl. duplicate-letter
cases; seeded daily word deterministic per date and different across dates;
word-list rules (5 letters, no dups, no Arabic variants); initData HMAC
validation against the Telegram-docs test vector (valid passes, tampered /
wrong-token / stale fails); non-dictionary guesses rejected; store-backed
game flow incl. streaks, restorable streaks, and stats.

## Getting it live

> **Full click-by-click runbook: [DEPLOY.md](DEPLOY.md)** — the summary
> below is the shape of it; the runbook is what the browser deployment
> follows (Render free tier for the API server, Netlify for the client).

User-side steps, in order:

1. **Create the bot** — in Telegram, talk to **@BotFather**, send `/newbot`,
   follow the prompts, and copy the token it gives you. Do **not** share the
   token with anyone; it goes into `server/.env` as `TELEGRAM_BOT_TOKEN`
   (never committed).
2. **Deploy the server** — any free host that runs Node 24 (e.g. Render free
   tier, Railway free trial, Fly.io free allowance, or a VPS you already have).
   Set the env vars from `.env.example` (at minimum `TELEGRAM_BOT_TOKEN`
   and `PUBLIC_URL` = the server's public URL). Keep `DEV_BYPASS_AUTH`
   unset/false.
3. **Set the Mini App URL** — in @BotFather, `/mybots` → your bot → Bot
   Settings → Menu Button → set the URL to your deployed **client** (the
   Vite build output, e.g. hosted on the same server or a static host).
   The bot's `/start` message also carries a Mini App button.
4. **Enable Telegram Stars payments** — in @BotFather, `/mybots` → your bot →
   Payments → enable Stars (Telegram handles the provider side; no payment
   provider token is needed for Stars). The app's invoice flow
   (`createInvoiceLink`, XTR currency) then works as implemented.
5. **Test with 20–30 people** — open the Mini App from a group chat to check
   the group leaderboard, play a full day, try a hint purchase, and check the
   daily reminder (opt-in via `/remind`, default 06:00 UTC ≈ 09:30 Tehran).

## Notes and open questions

- **In-Telegram runtime is unverified** — WebApp init, `openInvoice`, and
  haptics were never exercised inside real Telegram (needs a live bot + URL).
  The client degrades gracefully outside Telegram (preview banner, purchases
  blocked with a Persian notice).
- **Stars flow is implemented but never exercised with a real payment.**
- Product name "Kalameh — کلمه‌ی روز" is the working name; rename freely.
- Daily reminders default to 06:00 UTC; change `REMINDER_HOUR_UTC` in the
  server env to move them.

## License

MIT — see `LICENSE`.
