import { formatMoney } from '@/lib/money';
import type { QuoteLine } from '@/services/api/contracts';

/**
 * Presentation helpers for quotes. They only arrange and format amounts computed by the
 * pricing service – the UI never derives a price itself.
 */

export type QuoteLineKind = QuoteLine['kind'];

export interface QuoteLineGroup {
  kind: QuoteLineKind;
  label: string;
  lines: QuoteLine[];
}

const KIND_ORDER: readonly QuoteLineKind[] = ['base', 'option', 'customization', 'addon', 'discount'];

const KIND_LABELS: Record<QuoteLineKind, string> = {
  base: 'Base price',
  option: 'Options',
  customization: 'Customization',
  addon: 'Accessories',
  discount: 'Discounts',
};

/** Quote lines grouped by kind, in reading order, without empty groups. */
export function groupQuoteLines(lines: readonly QuoteLine[]): QuoteLineGroup[] {
  return KIND_ORDER.map((kind) => ({
    kind,
    label: KIND_LABELS[kind],
    lines: lines.filter((line) => line.kind === kind),
  })).filter((group) => group.lines.length > 0);
}

/** "$1,299.00", or "−$64.95" with a true minus sign for credits. */
export function formatSignedMoney(amount: number, currency: string): string {
  return amount < 0 ? `−${formatMoney(-amount, currency)}` : formatMoney(amount, currency);
}

/** "12 × $20.00": how a line's amount comes about when it is billed for several items. */
export function quoteLineMath(line: QuoteLine, currency: string): string | undefined {
  return line.quantity > 1 ? `${line.quantity} × ${formatSignedMoney(line.unitAmount, currency)}` : undefined;
}

const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

/** "4:35 PM" */
export function formatQuoteTime(isoDate: string): string {
  return timeFormat.format(new Date(isoDate));
}
