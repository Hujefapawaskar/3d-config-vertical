import { Info, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { CartContents } from '@/features/checkout/CartContents';
import { closeCartDrawer, useCartDrawer } from '@/features/checkout/cartDrawerStore';
import { isDemoCartActive } from '@/features/checkout/demoCart';
import { IconButton } from '@/ui/Button';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

const BACKDROP = '[data-drawer-backdrop]';
const PANEL = '[data-drawer-panel]';
const ENTRIES = '[data-cart-entry]';

/** Slide-over showing the demo cart. Renders nothing unless the mock adapter takes the orders. */
export function CartDrawer() {
  return isDemoCartActive() ? <DemoCartDrawer /> : null;
}

/** Keeps the page behind the drawer from scrolling while it is open. */
function useScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [locked]);
}

/**
 * Built on a native modal <dialog>: the browser makes the page behind it inert, keeps focus
 * inside, closes it on Esc and returns focus to where it was. GSAP slides it in and keeps it
 * open until the slide-out has finished.
 */
function DemoCartDrawer() {
  const open = useCartDrawer((state) => state.open);
  const justAdded = useCartDrawer((state) => state.justAdded);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const transition = useRef<gsap.core.Timeline | null>(null);
  const titleId = useId();
  const statusId = useId();
  const noteId = useId();
  useScrollLock(open);

  useGSAP(
    () => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      // A toggle during a running slide continues from where the panel is.
      transition.current?.kill();
      const duration = (seconds: number) => (prefersReducedMotion() ? 0 : seconds);

      if (open) {
        if (!dialog.open) {
          dialog.showModal();
          gsap.set(BACKDROP, { opacity: 0 });
          gsap.set(PANEL, { xPercent: 100 });
          const entries = dialog.querySelectorAll(ENTRIES);
          if (entries.length) {
            gsap.fromTo(
              entries,
              { y: 12, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: duration(0.35),
                delay: 0.12,
                stagger: 0.05,
                clearProps: 'transform,opacity',
              },
            );
          }
        }
        transition.current = gsap
          .timeline()
          .to(BACKDROP, { opacity: 1, duration: duration(0.25), ease: 'power1.out' })
          .to(PANEL, { xPercent: 0, duration: duration(0.45), ease: 'power3.out' }, 0);
      } else if (dialog.open) {
        transition.current = gsap
          .timeline({ onComplete: () => dialog.close() })
          .to(PANEL, { xPercent: 100, duration: duration(0.3), ease: 'power2.in' })
          .to(BACKDROP, { opacity: 0, duration: duration(0.25) }, 0);
      }
    },
    { dependencies: [open], scope: dialogRef },
  );

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={justAdded ? `${statusId} ${noteId}` : noteId}
      onCancel={(event) => {
        // Esc: animate out instead of the browser's instant close.
        event.preventDefault();
        closeCartDrawer();
      }}
      onClose={closeCartDrawer}
      className="text-ink fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0 backdrop:bg-transparent"
    >
      <div
        data-drawer-backdrop
        aria-hidden="true"
        onClick={closeCartDrawer}
        className="bg-ink/40 absolute inset-0"
      />
      <div
        data-drawer-panel
        className="bg-surface shadow-panel absolute inset-y-0 right-0 flex w-full max-w-md flex-col"
      >
        <header className="border-line flex items-center justify-between gap-3 border-b py-3 pr-3 pl-5">
          <h2 id={titleId} className="font-display text-lg font-semibold">
            Your cart
          </h2>
          {justAdded && (
            <p id={statusId} className="sr-only">
              Your design was added to the cart.
            </p>
          )}
          <IconButton label="Close cart" onClick={closeCartDrawer}>
            <X className="size-5" />
          </IconButton>
        </header>
        <p
          id={noteId}
          className="bg-accent-soft text-accent-strong mx-5 mt-4 flex items-start gap-2 rounded-lg px-3 py-2 text-xs leading-relaxed"
        >
          <Info className="mt-px size-4 shrink-0" />
          Demo cart — in your Shopify store this is the real cart
        </p>
        <CartContents justAdded={justAdded} onContinue={closeCartDrawer} />
      </div>
    </dialog>
  );
}
