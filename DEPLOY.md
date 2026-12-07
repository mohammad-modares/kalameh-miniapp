# Kalameh — کلمه‌ی روز: DEPLOY.md (deployment runbook)

Click-by-click guide to get the game live. **Do not deploy from this file
alone — the browser steps below are the deployment; this file only tells
you what to click.** Nothing here costs money (Render free tier + Netlify
free tier). No step shares the bot token in chat or in any file that is
committed — the token lives only in `server/.env` (gitignored) and in the
Render dashboard's secret env vars.

## Before you start

- [ ] Bot exists: **@kalameh_game_bot** (created via @BotFather).
- [ ] Bot token is in `server/.env` as `TELEGRAM_BOT_TOKEN` (gitignored —
  never commit it, never paste it into chat).
- [ ] Latest code is on GitHub: https://github.com/mohammad-modares/kalameh-miniapp
      (`main` branch; `render.yaml` at the repo root, `client/netlify.toml`
      in the client folder).
- [ ] You have (free) accounts at [dashboard.render.com](https://dashboard.render.com)
      and [app.netlify.com](https://app.netlify.com) — sign up with GitHub
      if you don't have them yet.
- [ ] `DEV_BYPASS_AUTH` is **off** everywhere (it is unset by default —
  never set it to `true` on a deployed server).

**Architecture:** one Render web service (Node 24 API server, `server/`)
+ one Netlify static site (Vite client build, `client/`). The client calls
the API cross-origin, so the client build bakes in `VITE_API_URL` and the
server allows the Netlify origin via `CORS_ORIGINS`. Order matters:
**Render first, then Netlify, then back to Render** to wire the URLs.

---

## Step 1 — Render: create the API server (Blueprint)

1. Open https://dashboard.render.com → **New +** → **Blueprint**.
2. Connect GitHub if asked, select the repo
   `mohammad-modares/kalameh-miniapp`, branch `main`.
   Render reads `render.yaml` from the repo root and shows one service:
   **kalameh-server** (web, Node, free plan, region Frankfurt).
3. When it asks for environment variables:
   - `TELEGRAM_BOT_TOKEN` → paste the token from `server/.env`.
     (Secret — Render stores it encrypted; it never appears in the repo.)
   - `WEBAPP_URL` and `CORS_ORIGINS` → **leave blank for now**
     (the Netlify URL does not exist yet — step 3 fills them in).
   - `RUN_BOT` is already `true`, `NODE_VERSION` is already `24.22.1`.
4. Click **Apply** / **Create**. Render installs, builds
   (`npm install && npm run build`) and starts the service
   (`npm start`). First build takes ~2–3 minutes.
5. When the deploy shows **Live**, open the service page and copy the URL
   at the top — it looks like `https://kalameh-server.onrender.com`
   (Render may add a suffix if the name is taken; use the exact URL it
   shows). **Write it down — this is your `API_URL`.**
6. Verify: open `<API_URL>/health` in a browser. You must see
   `{"ok":true}`. If you see that, the server is up.
   - If the deploy fails, open the **Logs** tab: the usual causes are
     a wrong Node version (must be 24 — `NODE_VERSION` is set in
     `render.yaml`) or a failed build (`npm run build` must pass locally
     first — it does).

> The server reads its public URL from Render automatically
> (`RENDER_EXTERNAL_URL`), so you do **not** need to set `PUBLIC_URL`.
> The bot runs in **long-polling mode** inside the server process by
> default (`RUN_BOT=true`) — no webhook to register.

---

## Step 2 — Netlify: deploy the Mini App client

1. Open https://app.netlify.com → **Add new site** → **Import an existing
   project** → **Deploy with GitHub** → select
   `mohammad-modares/kalameh-miniapp`.
2. On the deploy-settings screen set:
   - **Base directory:** `client`
   - **Build command:** `npm run build` (already in `client/netlify.toml`)
   - **Publish directory:** `dist` (already in `client/netlify.toml`)
3. **Before clicking Deploy**, add the environment variable (this is
   baked into the client build — adding it later needs a redeploy):
   - Click **Add environment variables** (or Site settings → Environment
     variables after import) and add:
     - Key: `VITE_API_URL`
     - Value: your Render URL from step 1, e.g.
       `https://kalameh-server.onrender.com` (no trailing slash).
4. Click **Deploy**. First build takes ~1–2 minutes.
5. When it shows **Published**, copy the site URL at the top — it looks
   like `https://kalameh-miniapp.pages.dev` (or a random name Netlify assigned;
   use the exact URL it shows). **Write it down — this is your `APP_URL`.**
6. Verify: open `<APP_URL>` in a browser. Outside Telegram you should see
   the game with a preview banner (the board works in preview mode; real
   play needs Telegram initData — step 5 tests that).

---

## Step 3 — Render: point the server at the client

1. In the Render dashboard, open the **kalameh-server** service →
   **Environment** tab.
2. Set these two variables to your Netlify URL from step 2 (no trailing
   slash):
   - `CORS_ORIGINS` = `https://kalameh-miniapp.pages.dev` (your real `APP_URL`)
   - `WEBAPP_URL` = `https://kalameh-miniapp.pages.dev` (same value)
3. Click **Save Changes**. Render automatically redeploys/restarts the
   service (takes ~1 minute). This is what lets the Mini App call the API
   (CORS) and what the bot's `/start` button links to.
4. Verify again: `<API_URL>/health` still returns `{"ok":true}`.

---

## Step 4 — BotFather: wire the bot to the Mini App + enable Stars

In Telegram (your own app — @BotFather):

1. Send `/mybots` → tap **@kalameh_game_bot** → **Bot Settings** →
   **Menu Button** → **Configure Menu Button**.
2. Set the button text to `بازی کن` (or `Play`) and the URL to your
   Netlify `APP_URL` from step 2. Save.
3. Enable Stars payments: `/mybots` → **@kalameh_game_bot** →
   **Bot Settings** → **Payments** → enable **Telegram Stars**.
   (No payment-provider token is needed for Stars — Telegram handles it.
   The app's invoice flow uses XTR currency and is already implemented.)
4. Optional — set a bot description / about text while you're here:
   `/mybots` → bot → **Edit Bot** → **Edit Description**:
   `کلمه‌ی روز — هر روز یک کلمه‌ی ۵ حرفی فارسی، ۶ تلاش، استریک و لیدربورد گروهی.`

---

## Step 5 — Smoke test (do all of these)

1. In Telegram, open **@kalameh_game_bot** → tap **/start** → tap the
   **Menu Button** (bottom-left) or the Mini App button in the message.
   The game must open inside Telegram.
2. Play today's word: type a 5-letter guess on the on-screen keyboard →
   colours must come back (🟩/🟨/⬜). Finish or abandon the game.
3. Check the streak + stats display updates after the game.
4. Open the Mini App from a **group** chat (add the bot to a group, open
   the app from there) → the group leaderboard must show the players of
   that group.
5. Share: tap the share button after finishing → the 🟩🟨⬜ grid must
   copy/share **without revealing the word**.
6. Stars (test with a small purchase): tap **Hint** → the Stars invoice
   must open inside Telegram. If Telegram offers a test payment, use it;
   do **not** spend real Stars until the test group confirms the flow.
7. Reminder: in the bot chat send `/remind` → it must confirm opt-in.
   (Reminders go out at 06:00 UTC ≈ 09:30 Tehran by default.)
8. Re-check `<API_URL>/health` → `{"ok":true}`.

If all 8 pass, invite the 20–30 testers (a group chat is best — the
group leaderboard is the growth loop).

---

## Honest caveats (read before the test)

- **Render free tier sleeps.** After ~15 minutes with no inbound traffic
  the service spins down; the next request takes ~30–60s to wake it, and
  the bot's long-polling pauses while it sleeps — daily reminders can be
  delayed. Acceptable for a 20–30 person test; not for production.
- **Ephemeral filesystem = data resets.** Render free tier has no
  persistent disk, so the SQLite database (`server/data/`) is wiped every
  time the service restarts or redeploys. **Streaks, plays and
  leaderboards reset on restart.** Acceptable for the test; the follow-up
  if the test goes well is a persistent host (Fly.io volume, or his VPS)
  — the code already supports it, it is only a hosting change.
- **Node 24 is required** (`node:sqlite`). Both `render.yaml`
  (`NODE_VERSION=24.22.1`) and `client/netlify.toml` (`NODE_VERSION=24`)
  pin it — do not change these to an older version.
- **Never set `DEV_BYPASS_AUTH=true` on Render/Netlify.** It lets anyone
  play as the dev user without Telegram auth.
- **Never commit `server/.env`** (it is gitignored). The only place the
  real token lives is `server/.env` on the dev machine and Render's
  secret env vars.
- **Webhook (optional, not needed for the test).** The bot polls by
  default. If you later want webhook mode (instant updates, no polling):
  set `RUN_BOT=false` on Render and register the webhook once in a
  browser with
  `https://api.telegram.org/bot<TOKEN>/setWebhook?url=<API_URL>/telegram/webhook`
  (replace `<TOKEN>` and `<API_URL>` — the token stays in the URL bar,
  never in chat). Do not run polling and webhook at the same time.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Render build fails | Run `npm run build` in `server/` locally first; check the Render log tab — usually a Node version or a TS error. |
| `/health` returns 502 / service won't start | Check Render logs; confirm `TELEGRAM_BOT_TOKEN` is set (empty token is fine for the game, but a malformed one crashes the bot start — the server logs say so). |
| Mini App opens but guesses fail / "خطا در اتصال" | `VITE_API_URL` wrong or missing in the Netlify build (rebuild after setting it), or `CORS_ORIGINS` on Render doesn't match the Netlify URL (no trailing slash, exact host). |
| Stars invoice never opens / 503 `stars_unavailable` | No bot token on the server, or Stars not enabled in BotFather (step 4.3). |
| Bot doesn't answer /start | Service asleep (Render free tier) — open `<API_URL>/health` once to wake it, then retry. Or the bot token on Render is wrong. |
| Streaks/leaderboard empty after a redeploy | Expected on the free tier (ephemeral disk) — see caveats. |
