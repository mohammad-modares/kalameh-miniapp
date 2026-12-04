import { PRICES, PRODUCT_TITLES } from '../../src/shared/pricing.js';
import { THEMES } from '../../src/shared/themes.js';
import type { ProductId } from '../../src/shared/types.js';

/**
 * Telegram Stars payments via the Bot API (XTR currency).
 *
 * NO real payment is attempted unless a bot token is configured AND the
 * user opens the invoice in Telegram and confirms it. The server only
 * creates the invoice link; Telegram handles the money.
 * https://core.telegram.org/bots/api#createinvoicelink
 */

export interface InvoiceResult {
  invoiceLink: string;
  purchaseId: number;
}

export async function createStarsInvoice(
  botToken: string,
  title: string,
  description: string,
  payload: string,
  amountStars: number,
): Promise<string> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/createInvoiceLink`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title,
      description,
      payload,
      provider_token: '', // empty = digital goods paid with Stars
      currency: 'XTR',
      prices: [{ label: title, amount: amountStars }],
    }),
  });
  const json = (await res.json()) as { ok: boolean; result?: string; description?: string };
  if (!json.ok || typeof json.result !== 'string') {
    throw new Error(`createInvoiceLink failed: ${json.description ?? 'unknown error'}`);
  }
  return json.result;
}

/** Price + title for a product (theme price comes from the theme itself). */
export function priceFor(product: ProductId, themeId?: string): number {
  if (product === 'theme') {
    const theme = THEMES.find((t) => t.id === themeId);
    if (!theme) throw new Error(`unknown theme: ${themeId}`);
    return theme.priceStars;
  }
  return PRICES[product];
}

export function titleFor(product: ProductId, themeId?: string): string {
  if (product === 'theme') {
    const theme = THEMES.find((t) => t.id === themeId);
    return theme ? `Kalameh Theme — ${theme.name}` : PRODUCT_TITLES.theme;
  }
  return PRODUCT_TITLES[product];
}
