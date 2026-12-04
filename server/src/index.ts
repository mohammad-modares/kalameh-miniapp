import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createBot, sendDailyReminders } from './bot.js';
import { createStore } from './store.js';

const config = loadConfig();
const store = createStore();

const app = createApp(config, store);

app.listen(config.port, () => {
  console.log(`[kalameh] server listening on http://localhost:${config.port}`);
  console.log(`[kalameh] bot token: ${config.botToken ? 'configured' : 'NOT SET (Stars + bot disabled)'}`);
  console.log(`[kalameh] dev auth bypass: ${config.devBypassAuth ? 'ON (local testing only!)' : 'off'}`);
});

// Bot in long-polling mode (default). If you set a Telegram webhook instead,
// set RUN_BOT=false — polling and webhook cannot run at the same time.
if (config.botToken && config.runBot) {
  const bot = createBot(config.botToken, store, config.webAppUrl);
  bot.start().catch((err) => {
    console.error('[kalameh] bot failed to start (is a webhook set? set RUN_BOT=false):', err);
  });
  console.log('[kalameh] bot polling started');

  // Daily reminder: check every 10 minutes, send once per day at the
  // configured UTC hour to chats that opted in with /remind.
  let lastReminderDate = '';
  setInterval(() => {
    void (async () => {
      const now = new Date();
      if (now.getUTCHours() !== config.reminderHourUtc) return;
      const today = now.toISOString().slice(0, 10);
      if (today === lastReminderDate) return;
      lastReminderDate = today;
      const sent = await sendDailyReminders(bot, store, config.webAppUrl);
      console.log(`[kalameh] daily reminders sent: ${sent}`);
    })();
  }, 10 * 60 * 1000);
}

process.on('SIGINT', () => {
  store.close();
  process.exit(0);
});
process.on('SIGTERM', () => {
  store.close();
  process.exit(0);
});
