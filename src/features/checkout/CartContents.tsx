import { Lock, ShoppingBag } from 'lucide-react';
import { useId, useRef } from 'react';
import { CartEntry } from '@/features/checkout/CartEntry';
import { removeDemoCartLine, useDemoCart } from '@/features/checkout/demoCart';
import { formatMoney } from '@/lib/money';
import { cartSubtotal } from '@/services/commerce/adapters';
import { Button } from '@/ui/Button';

interface CartContentsProps {
  /** The newest entry was just added: it is marked as such. */
  justAdded: boolean;
  onContinue: () => void;
}

/** Body of the cart drawer: the adds (newest first) and the subtotal, or an empty state. */
export function CartContents({ justAdded, onContinue }: CartContentsProps) {
  const adds = useDemoCart((state) => state.adds);
  const subtotal = useDemoCart(cartSubtotal);
  const listRef = useRef<HTMLOListElement>(null);

  // The focused Remove button disappears with its line: keep keyboard focus in the cart.
  // When the cart empties, the empty state's button takes focus instead.
  const removeLine = (lineKey: string) => {
    listRef.current?.focus();
    removeDemoCartLine(lineKey);
  };

  if (!adds.length) return <EmptyCart onContinue={onContinue} />;
  return (
    <>
      <ol
        ref={listRef}
        tabIndex={-1}
        aria-label="Cart items"
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 focus:outline-none"
      >
        {adds.toReversed().map((add, index) => (
          <CartEntry key={add.id} add={add} justAdded={justAdded && index === 0} onRemoveLine={removeLine} />
        ))}
      </ol>
      <CartSummary subtotal={subtotal} currency={adds[0].currency} onContinue={onContinue} />
    </>
  );
}

function CartSummary({
  subtotal,
  currency,
  onContinue,
}: {
  subtotal: number;
  currency: string;
  onContinue: () => void;
}) {
  const checkoutNoteId = useId();
  return (
    <footer className="border-line space-y-3 border-t px-5 pt-4 pb-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-ink-muted text-sm font-medium">Subtotal</span>
          <span className="font-display text-xl font-semibold tabular-nums">
            {formatMoney(subtotal, currency)}
          </span>
        </div>
        <p className="text-ink-subtle mt-0.5 text-xs">
          Volume discounts, taxes and shipping are calculated at checkout.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={onContinue}>Keep designing</Button>
        <Button
          variant="primary"
          disabled
          aria-describedby={checkoutNoteId}
          icon={<Lock className="size-4" />}
        >
          Checkout
        </Button>
      </div>
      <p id={checkoutNoteId} className="text-ink-muted text-center text-xs">
        Checkout is disabled in this demo. In your store, Shopify takes over from here.
      </p>
    </footer>
  );
}

function EmptyCart({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 pb-10 text-center">
      <span className="bg-canvas text-ink-subtle grid size-14 place-items-center rounded-full">
        <ShoppingBag className="size-6" />
      </span>
      <p className="font-display text-base font-semibold">Your cart is empty</p>
      <p className="text-ink-muted max-w-60 text-sm">Add your custom tent and it will show up here.</p>
      {/* Mounted while the drawer is open only when its last line was just removed. */}
      <Button variant="secondary" className="mt-2" autoFocus onClick={onContinue}>
        Keep designing
      </Button>
    </div>
  );
}
