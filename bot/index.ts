/**
 * Standalone bot runner (long-polling mode).
 *
 * Use this ONLY if you run the bot as a separate process from the server.
 * The server itself (server/src/index.ts) already starts the bot in
 * polling mode by default — do NOT run both at once (Telegram delivers
 * each update to one receiver only, and polling + webhook conflict).
 *
 *   cd bot && npm install && TELEGRAM_BOT_TOKEN=... npm start
 *
 * Env: TELEGRAM_BOT_TOKEN (required), WEBAPP_URL, REMINDER_HOUR_UTC.
 * The daily reminder job runs here too (same 10-minute check as the server).
 */
import { loadConfig } from '../server/src/config.js';
import { createBot, sendDailyReminders } from '../server/src/bot.js';
import { createStore } from '../server/src/store.js';

const config = loadConfig();
if (!config.botToken) {
  console.error('TELEGRAM_BOT_TOKEN is not set. Copy .env.example to server/.env and fill it in.');
  process.exit(1);
}

const store = createStore();
const bot = createBot(config.botToken, store, config.webAppUrl);

await bot.start();
console.log('[kalameh-bot] polling started');

let lastReminderDate = '';
setInterval(() => {
  void (async () => {
    const now = new Date();
    if (now.getUTCHours() !== config.reminderHourUtc) return;
    const today = now.toISOString().slice(0, 10);
    if (today === lastReminderDate) return;
    lastReminderDate = today;
    const sent = await sendDailyReminders(bot, store, config.webAppUrl);
    console.log(`[kalameh-bot] daily reminders sent: ${sent}`);
  })();
}, 10 * 60 * 1000);

process.on('SIGINT', () => {
  store.close();
  process.exit(0);
});
process.on('SIGTERM', () => {
  store.close();
  process.exit(0);
});
