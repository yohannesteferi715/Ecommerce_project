/**
 * Shared currency formatting utilities.
 * YoShop operates in Ethiopian Birr (ETB) across storefront, checkout, admin, and AI responses.
 */

export const DEFAULT_CURRENCY = 'ETB';

export interface FormatCurrencyOptions {
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  fallback?: string;
}

/**
 * Normalize legacy/unspecified currency codes to ETB.
 */
export function normalizeCurrencyCode(currency?: string | null): string {
  const cleaned = (currency || '').trim().toUpperCase();
  if (!cleaned || cleaned === 'USD') {
    return DEFAULT_CURRENCY;
  }
  return cleaned;
}

/**
 * Parse a numeric or string monetary value safely.
 */
export function parseAmount(amount: string | number | null | undefined): number | null {
  if (amount === null || amount === undefined || amount === '') {
    return null;
  }
  const num = typeof amount === 'number' ? amount : parseFloat(String(amount));
  return Number.isFinite(num) ? num : null;
}

/**
 * Format a single monetary value in ETB (e.g. "ETB 1,250.00" or "-ETB 50.00").
 */
export function formatCurrency(
  amount: string | number | null | undefined,
  currency: string | null | undefined = DEFAULT_CURRENCY,
  options: FormatCurrencyOptions = {}
): string {
  const num = parseAmount(amount);
  if (num === null) {
    return options.fallback ?? '';
  }

  const code = normalizeCurrencyCode(currency);
  const minimumFractionDigits = options.minimumFractionDigits ?? 2;
  const maximumFractionDigits = Math.max(
    minimumFractionDigits,
    options.maximumFractionDigits ?? 2
  );

  const absFormatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits,
    maximumFractionDigits,
  });

  return num < 0 ? `-${code} ${absFormatted}` : `${code} ${absFormatted}`;
}

/**
 * Format a product price range in ETB (e.g. "ETB 500.00" or "ETB 500.00 – ETB 1,200.00").
 */
export function formatPriceRange(
  minPrice: string | number | null | undefined,
  maxPrice: string | number | null | undefined,
  currency: string | null | undefined = DEFAULT_CURRENCY,
  options: FormatCurrencyOptions = {}
): string {
  const minText = formatCurrency(minPrice, currency, options);
  const maxText = formatCurrency(maxPrice, currency, options);

  if (minText && maxText && minText !== maxText) {
    return `${minText} – ${maxText}`;
  }
  if (minText) {
    return minText;
  }
  if (maxText) {
    return maxText;
  }
  return options.fallback ?? '';
}
