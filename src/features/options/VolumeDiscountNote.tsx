import { BadgePercent } from 'lucide-react';
import { useState } from 'react';
import { usePricing } from '@/features/pricing/pricingStore';
import { formatMoney } from '@/lib/money';
import { cn } from '@/ui/cn';
import { Collapse } from '@/ui/Collapse';

/**
 * The quote's discount line (e.g. a volume discount), worded exactly as the pricing service
 * describes it – the UI never advertises discount tiers of its own.
 */
export function VolumeDiscountNote() {
  const line = usePricing((state) => state.quote?.lines.find((item) => item.kind === 'discount'));
  const currency = usePricing((state) => state.quote?.currency);
  const stale = usePricing((state) => state.status !== 'ready');
  // The last discount stays rendered while the note folds away.
  const [shown, setShown] = useState(line);
  if (line && line !== shown) setShown(line);

  return (
    <Collapse open={line !== undefined} className="pt-3">
      {shown && (
        <p
          className={cn(
            'bg-accent-soft text-ink flex items-start gap-2 rounded-lg px-3 py-2 text-sm transition-opacity',
            stale && 'opacity-60',
          )}
        >
          <BadgePercent aria-hidden="true" className="text-success mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold">{shown.label}</span>
            {shown.detail && ` · ${shown.detail}`}
            {currency && ` · you save ${formatMoney(-shown.amount, currency)}`}
          </span>
        </p>
      )}
    </Collapse>
  );
}
