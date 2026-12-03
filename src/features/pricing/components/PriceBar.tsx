import { RefreshCw } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { AddToCartButton } from '@/features/checkout';
import { AnimatedMoney } from '@/features/pricing/components/AnimatedMoney';
import { retryPricing, usePricing } from '@/features/pricing/pricingStore';
import { formatMoney } from '@/lib/money';
import type { Quote } from '@/services/api/contracts';
import { Button } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { Collapse } from '@/ui/Collapse';
import { Skeleton } from '@/ui/Skeleton';
import { Spinner } from '@/ui/Spinner';

interface PriceBarProps {
  /** 'panel': stacked, pinned under the desktop sidebar. 'bar': a single row for the mobile sticky bar. */
  variant?: 'panel' | 'bar';
  /** Off where the page shows its own Add to cart right above, such as the review step. */
  showCheckout?: boolean;
  className?: string;
}

/**
 * Live total from the pricing service, with its loading and error states, and the add-to-cart
 * action. While a new quote loads the previous total stays on screen (dimmed), so nothing
 * jumps; the new total then counts up or down to its value.
 */
export function PriceBar({ variant = 'panel', showCheckout = true, className }: PriceBarProps) {
  const { quote, status } = usePricing(useShallow((state) => ({ quote: state.quote, status: state.status })));
  const bar = variant === 'bar';
  const stale = status !== 'ready';

  return (
    <section aria-label="Order total" className={cn(bar ? 'flex items-center gap-3' : 'p-5', className)}>
      <div className={cn('min-w-0', bar && 'flex-1')}>
        <div className="flex h-5 items-center justify-between gap-2">
          <p className="text-ink-muted text-xs font-semibold tracking-wide uppercase">Total</p>
          {status === 'loading' && quote && <UpdatingIndicator showLabel={!bar} />}
        </div>
        {quote ? (
          <AnimatedMoney
            amount={quote.total}
            currency={quote.currency}
            className={cn(
              'font-display text-ink block leading-tight font-bold transition-opacity',
              bar ? 'text-xl' : 'text-3xl',
              stale && 'opacity-50',
            )}
          />
        ) : (
          <Skeleton className={cn('my-0.5 block', bar ? 'h-6 w-28' : 'h-8 w-40')} />
        )}
        {status === 'error' ? (
          <PriceError compact={bar} />
        ) : (
          <PriceNote quote={quote} compact={bar} dimmed={stale} />
        )}
      </div>
      {bar ? (
        showCheckout && <AddToCartButton showPrice={false} size="md" className="shrink-0" />
      ) : (
        <Collapse open={showCheckout} className="flex flex-col">
          <AddToCartButton showPrice={false} size="lg" className="mt-4 w-full" />
        </Collapse>
      )}
      <PriceAnnouncement quote={quote} ready={status === 'ready'} />
    </section>
  );
}

function UpdatingIndicator({ showLabel }: { showLabel: boolean }) {
  return (
    <span className="text-ink-muted inline-flex items-center gap-1.5 text-xs">
      <Spinner className="size-3.5" label="Updating price" />
      {showLabel && <span aria-hidden="true">Updating price…</span>}
    </span>
  );
}

function PriceNote({ quote, compact, dimmed }: { quote: Quote | null; compact: boolean; dimmed: boolean }) {
  if (!quote) return <Skeleton className="mt-1 block h-4 w-32" />;
  const hasAccessories = quote.lines.some((line) => line.kind === 'addon');
  const savings = -quote.discountTotal;
  return (
    <p className={cn('text-ink-muted mt-0.5 truncate text-xs transition-opacity', dimmed && 'opacity-60')}>
      {quote.quantity} × {formatMoney(quote.unitPrice, quote.currency)}
      {hasAccessories && ' + accessories'}
      {!compact && savings > 0 && (
        <>
          {' · '}
          <span className="text-ink font-semibold">You save {formatMoney(savings, quote.currency)}</span>
        </>
      )}
    </p>
  );
}

function PriceError({ compact }: { compact: boolean }) {
  const message = usePricing((state) => state.error);
  return (
    <div className="mt-1 flex items-center gap-2">
      <p className="text-danger min-w-0 truncate text-xs font-medium" title={message ?? undefined}>
        {compact ? 'Price unavailable' : (message ?? 'Price unavailable')}
      </p>
      <Button
        size="sm"
        variant="secondary"
        icon={<RefreshCw aria-hidden="true" className="size-3.5" />}
        onClick={retryPricing}
      >
        Retry
      </Button>
    </div>
  );
}

/** Screen-reader announcement of each new total (the animated figure itself is not live). */
function PriceAnnouncement({ quote, ready }: { quote: Quote | null; ready: boolean }) {
  return (
    <p className="sr-only" aria-live="polite">
      {quote && ready ? `Total ${formatMoney(quote.total, quote.currency)}` : ''}
    </p>
  );
}
