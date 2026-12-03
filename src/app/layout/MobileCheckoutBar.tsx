import { PriceBar } from '@/features/pricing/components';

/** Mobile: the total and Add to cart, stuck to the bottom of the screen while scrolling. */
export function MobileCheckoutBar() {
  return (
    <div className="border-line bg-surface/95 sticky bottom-0 z-30 border-t px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-16px_rgb(15_23_42/0.3)] backdrop-blur">
      <PriceBar variant="bar" />
    </div>
  );
}
