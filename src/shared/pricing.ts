import type { ProductId } from './types.js';

/**
 * Stars pricing — single source of truth for client and server.
 * Currency is XTR (Telegram Stars).
 */
export const PRICES: Record<ProductId, number> = {
  /** Reveal one unrevealed letter of today's word. */
  hint: 5,
  /** Restore a streak broken by exactly one missed day. */
  streak_restore: 15,
  /** Unlock one theme pack (price is per theme; see THEMES). */
  theme: 25,
};

/** Human-readable product titles for Telegram invoices (English, per Bot API). */
export const PRODUCT_TITLES: Record<ProductId, string> = {
  hint: 'Kalameh Hint — reveal one letter',
  streak_restore: 'Kalameh Streak Restore',
  theme: 'Kalameh Theme Pack',
};
