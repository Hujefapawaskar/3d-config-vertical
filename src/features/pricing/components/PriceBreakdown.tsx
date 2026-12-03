import { RefreshCw } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import {
  formatQuoteTime,
  formatSignedMoney,
  groupQuoteLines,
  quoteLineMath,
} from '@/features/pricing/components/quoteFormat';
import { retryPricing, usePricing } from '@/features/pricing/pricingStore';
import type { Quote } from '@/services/api/contracts';
import { Button } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { Skeleton } from '@/ui/Skeleton';

/** Itemized quote from the pricing service: lines by kind, totals, unit price and validity. */
export function PriceBreakdown({ className }: { className?: string }) {
  const { quote, status } = usePricing(useShallow((state) => ({ quote: state.quote, status: state.status })));

  return (
    <div className={cn('border-line overflow-hidden rounded-xl border', className)}>
      <h3 className="border-line bg-canvas/60 text-ink border-b px-4 py-2.5 text-sm font-semibold">
        Price breakdown
      </h3>
      {quote ? (
        <QuoteDetails quote={quote} stale={status !== 'ready'} />
      ) : status === 'error' ? (
        <QuoteUnavailable />
      ) : (
        <BreakdownSkeleton />
      )}
    </div>
  );
}

function QuoteDetails({ quote, stale }: { quote: Quote; stale: boolean }) {
  const { currency } = quote;
  return (
    <div aria-busy={stale} className={cn('transition-opacity', stale && 'opacity-60')}>
      {groupQuoteLines(quote.lines).map((group) => (
        <div key={group.kind} className="border-line border-b px-4 py-3">
          <h4 className="text-ink-muted text-[11px] font-semibold tracking-wide uppercase">{group.label}</h4>
          <dl className="mt-1.5 space-y-2">
            {group.lines.map((line) => (
              <AmountRow
                key={line.code}
                label={line.label}
                detail={line.detail}
                amount={formatSignedMoney(line.amount, currency)}
                math={quoteLineMath(line, currency)}
              />
            ))}
          </dl>
        </div>
      ))}
      <dl className="space-y-2 px-4 py-3">
        <AmountRow label="Subtotal" amount={formatSignedMoney(quote.subtotal, currency)} />
        {quote.discountTotal < 0 && (
          <AmountRow label="Discounts" amount={formatSignedMoney(quote.discountTotal, currency)} />
        )}
        <div className="border-line flex items-baseline justify-between gap-4 border-t pt-2.5">
          <dt className="text-ink text-sm font-semibold">Total</dt>
          <dd className="font-display text-ink text-xl font-bold tabular-nums">
            {formatSignedMoney(quote.total, currency)}
          </dd>
        </div>
        <AmountRow
          label="Price per item"
          detail="Before accessories and discounts"
          amount={formatSignedMoney(quote.unitPrice, currency)}
        />
      </dl>
      <p className="border-line bg-canvas/60 text-ink-muted border-t px-4 py-2.5 text-xs">
        Quote valid until {formatQuoteTime(quote.expiresAt)} · Prices in {currency}
      </p>
    </div>
  );
}

interface AmountRowProps {
  label: string;
  /** What the amount is for, e.g. the service's "2 peaks × $30.00". */
  detail?: string;
  amount: string;
  /** How the amount adds up across items, e.g. "12 × $60.00". */
  math?: string;
}

function AmountRow({ label, detail, amount, math }: AmountRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <dt className="text-ink min-w-0">
        {label}
        {detail && <span className="text-ink-muted block text-xs">{detail}</span>}
      </dt>
      <dd className="text-ink shrink-0 text-right font-medium tabular-nums">
        {amount}
        {math && <span className="text-ink-muted block text-xs font-normal">{math}</span>}
      </dd>
    </div>
  );
}

function QuoteUnavailable() {
  const message = usePricing((state) => state.error);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
      <p className="text-danger text-sm">{message ?? 'The price could not be calculated.'}</p>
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

const SKELETON_ROW_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'] as const;

function BreakdownSkeleton() {
  return (
    <div className="space-y-3 px-4 py-4" aria-hidden="true">
      {SKELETON_ROW_WIDTHS.map((width) => (
        <div key={width} className="flex items-center justify-between gap-4">
          <Skeleton className={cn('h-4', width)} />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
