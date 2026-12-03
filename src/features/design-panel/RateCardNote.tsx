import { Tag } from 'lucide-react';
import { useId } from 'react';
import { usePricing } from '@/features/pricing/pricingStore';
import { formatMoneyDelta } from '@/lib/money';

/**
 * What design choices cost, straight from the pricing service's rate card – the amounts
 * and their labels are never written in the UI, so a price change needs no deploy.
 */
export function RateCardNote() {
  const headingId = useId();
  const rateCard = usePricing((state) => state.quote?.rateCard);
  const currency = usePricing((state) => state.quote?.currency);
  if (!rateCard?.length || !currency) return null;

  return (
    <section aria-labelledby={headingId}>
      <div className="bg-canvas rounded-xl px-3.5 py-3">
        <h3 id={headingId} className="text-ink flex items-center gap-1.5 text-xs font-semibold">
          <Tag aria-hidden className="text-ink-muted size-3.5" />
          Design pricing
        </h3>
        <dl className="mt-2 flex flex-col gap-1 text-xs">
          {rateCard.map((rate) => (
            <div key={rate.code} className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-muted">{rate.label}</dt>
              <dd className="text-ink font-semibold tabular-nums">
                {formatMoneyDelta(rate.unitAmount, currency)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
