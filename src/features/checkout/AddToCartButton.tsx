import { Check, CircleAlert, LoaderCircle, ShoppingBag } from 'lucide-react';
import { useRef } from 'react';
import { isCheckoutBusy, type CheckoutStatus } from '@/features/checkout/checkoutStore';
import { useCheckout } from '@/features/checkout/useCheckout';
import { usePricing, type PricingStatus } from '@/features/pricing/pricingStore';
import { formatMoney } from '@/lib/money';
import { Button } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

export interface AddToCartButtonProps {
  className?: string;
  size?: 'md' | 'lg';
  /** Show the total inside the label ("Add to cart · $1,234.00"); off where the total is already shown. */
  showPrice?: boolean;
}

const STATUS_LABELS: Record<Exclude<CheckoutStatus, 'idle'>, string> = {
  pricing: 'Getting your price…',
  saving: 'Saving your design…',
  documenting: 'Preparing production proof…',
  adding: 'Adding to cart…',
  done: 'Added to cart',
  error: "Couldn't add to cart",
};

/** Why the button is disabled, or undefined when the customer can add to cart. */
function unavailableReason(
  hasQuote: boolean,
  pricingStatus: PricingStatus,
  pricingError: string | null,
): string | undefined {
  if (pricingStatus === 'error')
    return `No price available: ${pricingError ?? 'please try again in a moment.'}`;
  if (!hasQuote) return 'Calculating your price…';
  return undefined;
}

function StatusIcon({ status, className }: { status: CheckoutStatus; className: string }) {
  if (status === 'idle') return <ShoppingBag className={className} />;
  if (status === 'done') return <Check data-status-icon className={className} strokeWidth={2.75} />;
  if (status === 'error') return <CircleAlert data-status-icon className={className} />;
  return <LoaderCircle className={cn(className, 'animate-spin')} />;
}

/**
 * The primary call to action. Runs the whole checkout flow and narrates its steps in the
 * label. While a run is in progress the button stays focusable (aria-disabled rather than
 * disabled), so keyboard focus is not lost and returns here when the cart drawer closes.
 */
export function AddToCartButton({ className, size = 'lg', showPrice = true }: AddToCartButtonProps) {
  const { status, checkout } = useCheckout();
  const quote = usePricing((state) => state.quote);
  const pricingStatus = usePricing((state) => state.status);
  const pricingError = usePricing((state) => state.error);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useGSAP(
    () => {
      if (status !== 'done' || prefersReducedMotion()) return;
      gsap
        .timeline()
        .fromTo(
          buttonRef.current,
          { scale: 0.94 },
          { scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.4)', clearProps: 'transform' },
        )
        .from('[data-status-icon]', { scale: 0, rotation: -120, duration: 0.5, ease: 'back.out(2.5)' }, 0);
    },
    { dependencies: [status], scope: buttonRef },
  );

  const busy = isCheckoutBusy(status);
  const reason = busy ? undefined : unavailableReason(quote !== null, pricingStatus, pricingError);

  return (
    <Button
      ref={buttonRef}
      variant="primary"
      size={size}
      data-status={status}
      className={cn(
        'aria-busy:cursor-progress aria-disabled:cursor-default',
        'data-[status=done]:bg-success data-[status=done]:hover:bg-success',
        className,
      )}
      disabled={reason !== undefined}
      aria-disabled={busy || undefined}
      aria-busy={(busy && status !== 'done') || undefined}
      title={reason}
      icon={<StatusIcon status={status} className={size === 'lg' ? 'size-5' : 'size-4'} />}
      onClick={() => void checkout()}
    >
      {status !== 'idle' ? (
        STATUS_LABELS[status]
      ) : (
        <>
          Add to cart
          {showPrice && quote && (
            <span
              className={cn(
                'font-display font-semibold tabular-nums transition-opacity',
                pricingStatus === 'loading' && 'opacity-60',
              )}
            >
              <span aria-hidden="true" className="mr-2 font-sans font-normal opacity-60">
                ·
              </span>
              {formatMoney(quote.total, quote.currency)}
            </span>
          )}
        </>
      )}
    </Button>
  );
}
