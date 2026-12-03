/**
 * Money is always handled as integer minor units (cents) to avoid floating-point drift.
 * Only the presentation layer converts to a formatted string.
 */
export type Cents = number;

const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${currency}:${compact}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: compact ? 0 : 2,
      maximumFractionDigits: 2,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

/** 129900 → "$1,299.00" (or "$1,299" with `compact` when there are no cents). */
export function formatMoney(amount: Cents, currency = 'USD', options: { compact?: boolean } = {}): string {
  const compact = Boolean(options.compact) && amount % 100 === 0;
  return formatterFor(currency, compact).format(amount / 100);
}

/** Signed variant for price deltas: "+$40", "−$15", "Included". */
export function formatMoneyDelta(amount: Cents, currency = 'USD'): string {
  if (amount === 0) return 'Included';
  const sign = amount > 0 ? '+' : '−';
  return `${sign}${formatMoney(Math.abs(amount), currency, { compact: true })}`;
}

/** Converts a decimal amount from an external system (e.g. "12.5") to cents. */
export function toCents(amount: number | string): Cents {
  return Math.round(Number(amount) * 100);
}
