# Kalameh — کلمه‌ی روز (Telegram Mini App client)

Daily Persian word game (Wordle-like) as a Telegram Mini App. React 19 +
TypeScript + Vite, hand-styled CSS, no component library. Talks to the game
server over the API contract in `../server` (same origin in production, Vite
proxy `/api` → `http://localhost:3000` in dev).

## Run

```bash
npm install
npm run dev      # http://localhost:5173 — expects the server on :3000
```

Outside Telegram (plain desktop browser) the app runs in a preview mode:
a banner says so, API calls go out without the `x-telegram-init-data`
header, and Stars purchases are disabled. Inside Telegram the Mini App
authenticates via `WebApp.initData`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on :5173, `/api` proxied to :3000 |
| `npm run build` | `tsc -b && vite build` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (flat config) |
| `npm run preview` | Serve the production build on :5173 |

## Structure

- `src/main.tsx` — entry point
- `src/App.tsx` — game state machine, purchases, share, countdown
- `src/api.ts` — typed API client (sends `x-telegram-init-data`)
- `src/lib/telegram.ts` — Telegram WebApp SDK wrapper (ready/expand, haptics, theme colors)
- `src/lib/format.ts` — Persian digits / Gregorian date in Persian / countdown
- `src/lib/game-utils.ts` — local copies of shared pure helpers (see note in file)
- `src/components/` — `Board`, `Keyboard`, `StatsBar`, `ThemePicker`, `Leaderboard`
- `src/styles.css` — all styling; theme colors arrive as CSS variables from `App`

## Shared code

The client imports shared modules by relative path
(`../../src/shared/*.ts`): `types`, `themes`, `pricing`, `daily`.
`src/lib/game-utils.ts` holds verbatim local copies of `normalizeFa`,
`lettersOf`, `FA_LETTERS`, `mergeLetterStates` and `buildShareGrid` —
see the header comment there: `src/shared/normalize.ts` currently
declares `lettersOf` twice, which is a hard TypeScript error
(TS2323/TS2393) on any import of the normalize/evaluate chain. Once the
duplicate is removed upstream, delete that file and import from shared.

## Notes

- `@twa-dev/sdk` bundles `telegram-web-apps.js` as a side effect — do NOT
  add the CDN `<script>` tag to `index.html` (that would double-load it).
- Stars payments go only through `WebApp.openInvoice`; the client never
  calls the Telegram Bot API and never handles card details.
- The share text contains only the emoji grid, date and attempt count —
  never the answer.
