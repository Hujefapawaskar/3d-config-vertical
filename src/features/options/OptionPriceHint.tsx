import type { OptionGroup } from '@/core/model/product';
import { optionPriceHint } from '@/features/options/priceHint';
import { usePricing } from '@/features/pricing/pricingStore';
import { cn } from '@/ui/cn';
import { Skeleton } from '@/ui/Skeleton';

interface OptionPriceHintProps {
  /** Referenced by the option input's aria-describedby. */
  id: string;
  group: OptionGroup;
  valueId: string;
  selected: boolean;
  className?: string;
}

/**
 * Quoted price difference of an option value. Shows a skeleton until the first quote
 * arrives, and dims while a newer quote is loading.
 */
export function OptionPriceHint({ id, group, valueId, selected, className }: OptionPriceHintProps) {
  const quote = usePricing((state) => state.quote);
  const status = usePricing((state) => state.status);

  return (
    <span
      id={id}
      className={cn(
        'text-ink-muted tabular-nums transition-opacity',
        quote && status !== 'ready' && 'opacity-50',
        className,
      )}
    >
      {quote
        ? optionPriceHint(quote.optionDeltas[group.id]?.[valueId], group.selection, selected, quote.currency)
        : status !== 'error' && <Skeleton className="h-4 w-10 align-middle" />}
    </span>
  );
}
