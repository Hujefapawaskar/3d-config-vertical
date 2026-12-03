import { Tent } from 'lucide-react';
import { HeaderActions } from '@/app/layout/HeaderActions';
import { HistoryControls } from '@/app/layout/HistoryControls';
import type { ShellLayout } from '@/app/layout/shellLayout';
import { ViewModeControl } from '@/app/layout/ViewModeControl';
import { useProduct } from '@/core/store/hooks';
import { CartIndicator } from '@/features/checkout';
import { cn } from '@/ui/cn';

/**
 * Top bar: product title, undo/redo, view mode (desktop), share / start over and the cart.
 * Embedded, it is slimmer and the title is visually hidden – the host page shows its own.
 */
export function AppHeader({ layout }: { layout: ShellLayout }) {
  const product = useProduct();
  const { isDesktop, embedded } = layout;

  return (
    <header
      className={cn(
        'border-line bg-surface relative z-30 flex shrink-0 items-center gap-2 border-b',
        embedded ? 'h-12 px-3' : 'h-14 px-3 sm:px-4 lg:h-16 lg:gap-3 lg:px-6',
      )}
    >
      {embedded ? (
        <h1 className="sr-only">{product.title}</h1>
      ) : (
        <ProductTitle title={product.title} subtitle={isDesktop ? product.subtitle : undefined} />
      )}
      <div className="flex items-center gap-1 lg:gap-3">
        <HistoryControls />
        {isDesktop && <ViewModeControl />}
      </div>
      <div className="ml-auto flex items-center gap-1 lg:gap-2">
        {isDesktop && !embedded && <span aria-hidden="true" className="bg-line mr-1 h-6 w-px" />}
        <HeaderActions compact={!isDesktop} />
        <CartIndicator />
      </div>
    </header>
  );
}

function ProductTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 lg:gap-3">
      {/* Phones need the room for the title. */}
      <span
        aria-hidden="true"
        className="bg-accent hidden size-8 shrink-0 place-items-center rounded-lg text-white shadow-sm sm:grid lg:size-9"
      >
        <Tent className="size-[18px] lg:size-5" />
      </span>
      <div className="min-w-0">
        <h1 className="font-display text-ink truncate text-sm leading-tight font-bold sm:text-[15px] lg:text-lg">
          {title}
        </h1>
        {subtitle && <p className="text-ink-muted truncate text-xs">{subtitle}</p>}
      </div>
    </div>
  );
}
