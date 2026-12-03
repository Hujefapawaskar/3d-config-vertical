import { ShoppingBag } from 'lucide-react';
import { useRef } from 'react';
import { openCartDrawer } from '@/features/checkout/cartDrawerStore';
import { isDemoCartActive, useDemoCart } from '@/features/checkout/demoCart';
import { cartItemCount } from '@/services/commerce/adapters';
import { IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

/** Header cart button with an item count. Only the demo cart has a cart inside the app. */
export function CartIndicator({ className }: { className?: string }) {
  return isDemoCartActive() ? <DemoCartButton className={className} /> : null;
}

function DemoCartButton({ className }: { className?: string }) {
  const count = useDemoCart(cartItemCount);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const previousCount = useRef(count);

  // The badge bumps when something is added (not when a saved cart is restored on load).
  useGSAP(
    () => {
      const added = count > previousCount.current;
      previousCount.current = count;
      if (!added || prefersReducedMotion()) return;
      gsap.fromTo(badgeRef.current, { scale: 1.6 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' });
    },
    { dependencies: [count] },
  );

  return (
    <IconButton
      label={count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart'}
      aria-haspopup="dialog"
      onClick={openCartDrawer}
      className={cn('relative', className)}
    >
      <ShoppingBag className="size-5" />
      {count > 0 && (
        <span
          ref={badgeRef}
          aria-hidden="true"
          className="bg-accent ring-surface absolute -top-0.5 -right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 text-[10px] leading-none font-semibold text-white ring-2"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </IconButton>
  );
}
