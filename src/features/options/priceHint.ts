import type { OptionGroup } from '@/core/model/product';
import { formatMoneyDelta, type Cents } from '@/lib/money';

/**
 * Text of an option value's price hint, from the quote's `optionDeltas` (per item):
 *  - single choice: the difference versus the current choice ("+$100", "−$200", "Same price"),
 *    and nothing on the current choice itself;
 *  - multiple choice (add-ons): what adding the value costs ("+$79").
 * Returns null when the service quoted no delta for the value.
 */
export function optionPriceHint(
  delta: Cents | undefined,
  selection: OptionGroup['selection'],
  selected: boolean,
  currency: string,
): string | null {
  if (delta === undefined) return null;
  if (selection === 'single') {
    if (selected) return null;
    if (delta === 0) return 'Same price';
  }
  return formatMoneyDelta(delta, currency);
}
