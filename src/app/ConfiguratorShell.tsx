import { useId } from 'react';
import { AppHeader } from '@/app/layout/AppHeader';
import { MobileCheckoutBar } from '@/app/layout/MobileCheckoutBar';
import { shellClasses, useShellLayout } from '@/app/layout/shellLayout';
import { Sidebar } from '@/app/layout/Sidebar';
import { Stage } from '@/app/layout/Stage';
import { CartDrawer } from '@/features/checkout';
import { cn } from '@/ui/cn';
import { Toaster } from '@/ui/Toaster';

/**
 * The configurator's layout. Desktop: a full-height app – header, the 3D/2D stage and a
 * step sidebar that scrolls on its own with the price pinned under it. Mobile: the stage
 * on top, the steps below it and a sticky checkout bar.
 */
export function ConfiguratorShell() {
  const layout = useShellLayout();
  const classes = shellClasses(layout);
  const configurationId = useId();

  return (
    <div className={cn('bg-canvas text-ink', classes.root)}>
      <a
        href={`#${configurationId}`}
        className="bg-surface text-accent shadow-panel sr-only z-50 rounded-lg px-3 py-2 text-sm font-semibold focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to configuration
      </a>
      <AppHeader layout={layout} />
      <main className={classes.main}>
        <Stage layout={layout} className={classes.stage} />
        <Sidebar layout={layout} id={configurationId} />
      </main>
      {!layout.isDesktop && <MobileCheckoutBar />}
      <Toaster className={classes.toaster} />
      <CartDrawer />
    </div>
  );
}
