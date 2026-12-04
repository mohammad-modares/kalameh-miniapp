import { Bot, InlineKeyboard } from 'grammy';
import type { Store } from './store.js';

/**
 * Telegram bot: /start (Mini App button), /help, /remind (daily reminder
 * opt-in/out), plus Stars payment handling (pre-checkout + successful
 * payment). The game itself lives in the Mini App + server API.
 *
 * The bot runs EITHER in long-polling mode (RUN_BOT=true, default) OR
 * behind the server's /telegram/webhook route — never both at once.
 * If you set a webhook in BotFather, set RUN_BOT=false.
 */

export function webAppKeyboard(webAppUrl: string): InlineKeyboard {
  return new InlineKeyboard().webApp('🎮 بازی کلمه‌ی امروز', webAppUrl);
}

export function createBot(token: string, store: Store, webAppUrl: string): Bot {
  const bot = new Bot(token);

  bot.command('start', async (ctx) => {
    await ctx.reply(
      'سلام! 👋\n\n' +
        'به «کلمه‌ی روز» خوش آمدی — هر روز یک کلمه‌ی پنج‌حرفی فارسی، شش فرصت حدس.\n\n' +
        'برای بازی، روی دکمه‌ی زیر بزن.\n' +
        'با /remind می‌توانی یادآوری روزانه را روشن یا خاموش کنی.',
      { reply_markup: webAppKeyboard(webAppUrl) },
    );
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(
      '«کلمه‌ی روز» — حدس کلمه‌ی پنج‌حرفی فارسی:\n\n' +
        '🟩 حرف درست در جای درست\n' +
        '🟨 حرف درست در جای اشتباه\n' +
        '⬜ حرف در کلمه نیست\n\n' +
        'دستورها:\n' +
        '/start — باز کردن بازی\n' +
        '/remind — روشن/خاموش کردن یادآوری روزانه\n' +
        '/help — همین راهنما',
    );
  });

  bot.command('remind', async (ctx) => {
    const chatId = ctx.chat.id;
    const userId = ctx.from?.id;
    if (!userId) return;
    const current = store.getReminders().some((r) => r.chatId === chatId);
    store.setReminder(chatId, userId, !current);
    await ctx.reply(
      !current
        ? 'یادآوری روزانه روشن شد ✅ — هر روز صبح کلمه‌ی جدید را یادآوری می‌کنم.'
        : 'یادآوری روزانه خاموش شد.',
    );
  });

  // Stars: answer the pre-checkout query. Only approve invoices we created
  // and that are still pending.
  bot.on('pre_checkout_query', async (ctx) => {
    const payload = ctx.preCheckoutQuery.invoice_payload;
    const match = /^kalameh:(\d+)$/.exec(payload);
    const purchase = match ? store.getPurchase(Number(match[1])) : null;
    const ok = purchase !== null && purchase.status === 'pending';
    await ctx.answerPreCheckoutQuery(ok, {
      error_message: ok ? undefined : 'این صورت‌حساب معتبر نیست.',
    });
  });

  // Stars: payment succeeded — mark the purchase paid so the client can
  // redeem it (hint / streak restore / theme).
  bot.on('message:successful_payment', async (ctx) => {
    const payment = ctx.message.successful_payment;
    const match = /^kalameh:(\d+)$/.exec(payment.invoice_payload);
    if (!match) return;
    const purchase = store.getPurchase(Number(match[1]));
    if (purchase && purchase.status === 'pending') {
      store.updatePurchaseStatus(purchase.id, 'paid');
    }
  });

  return bot;
}

/** Send the daily reminder to every opted-in chat (once per day). */
export async function sendDailyReminders(
  bot: Bot,
  store: Store,
  webAppUrl: string,
): Promise<number> {
  let sent = 0;
  for (const { chatId } of store.getReminders()) {
    try {
      await bot.api.sendMessage(
        chatId,
        '☀️ کلمه‌ی امروز آماده‌ست! شش فرصت داری — بزن بریم:',
        { reply_markup: webAppKeyboard(webAppUrl) },
      );
      sent++;
    } catch (err) {
      console.warn(`[kalameh] reminder to ${chatId} failed:`, err);
    }
  }
  return sent;
}
