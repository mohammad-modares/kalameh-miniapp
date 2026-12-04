/**
 * Thin wrapper around the Telegram WebApp SDK (@twa-dev/sdk).
 *
 * The SDK bundles telegram-web-apps.js as a side effect, so `WebApp` exists
 * even when the Mini App is opened in a plain desktop browser — `initData`
 * is just empty there and the methods become no-ops. Every call is still
 * guarded so a missing/older Telegram client can never crash the app.
 */
import WebApp from '@twa-dev/sdk';

export const tg = WebApp;

/** True only when opened inside Telegram with a signed initData payload. */
export function isTelegram(): boolean {
  return Boolean(WebApp.initData);
}

/** Raw initData string (empty outside Telegram). Sent as x-telegram-init-data. */
export function telegramInitData(): string {
  return WebApp.initData ?? '';
}

/** BCP-47 language code Telegram reports for this user (e.g. 'en', 'es-ES'). */
export function telegramLanguageCode(): string | undefined {
  return WebApp.initDataUnsafe?.user?.language_code;
}

export function chatType(): string | undefined {
  return WebApp.initDataUnsafe?.chat_type;
}

export function chatInstance(): string | undefined {
  return WebApp.initDataUnsafe?.chat_instance;
}

/** Group/supergroup chats (or any chat_instance) get the leaderboard section. */
export function isGroupChat(): boolean {
  const t = chatType();
  return t === 'group' || t === 'supergroup' || chatInstance() !== undefined;
}

export function initTelegramApp(): void {
  try {
    WebApp.ready();
    WebApp.expand();
  } catch {
    /* Not inside Telegram — ignore. */
  }
}

export function applyTelegramThemeColors(background: string): void {
  // Theme colors are always #rrggbb hex; the SDK types require the `#…` form.
  const color = background as `#${string}`;
  try {
    WebApp.setHeaderColor(color);
    WebApp.setBackgroundColor(color);
  } catch {
    /* Older clients may not support this — ignore. */
  }
}

export function hapticImpact(
  style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft',
): void {
  try {
    WebApp.HapticFeedback.impactOccurred(style);
  } catch {
    /* Ignore — haptics are best-effort. */
  }
}

export function hapticNotification(type: 'error' | 'success' | 'warning'): void {
  try {
    WebApp.HapticFeedback.notificationOccurred(type);
  } catch {
    /* Ignore — haptics are best-effort. */
  }
}
