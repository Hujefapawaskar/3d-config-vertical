import { useRef, useState, type ReactNode } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

interface CollapseProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

const ENTER = { duration: 0.3, ease: 'power2.out' } as const;
const EXIT = { duration: 0.22, ease: 'power2.in' } as const;

/**
 * Reveals or hides content with a short height + fade. Hidden content is unmounted, but
 * only after its exit animation; nothing animates on the first render, so content that is
 * open from the start simply appears.
 */
export function Collapse({ open, children, className }: CollapseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState(open);
  // Remembers the state the element is animating towards, so mounts and StrictMode
  // re-runs (where `open` did not change) never animate.
  const target = useRef(open);
  if (open && !present) setPresent(true);

  useGSAP(
    () => {
      if (target.current === open) return;
      target.current = open;
      const element = ref.current;
      if (!element || prefersReducedMotion()) {
        if (!open) setPresent(false);
        return;
      }
      gsap.killTweensOf(element);
      gsap.set(element, { overflow: 'hidden' });
      if (open) {
        // A reversed exit continues from its current height; a fresh mount starts closed.
        if (!element.style.height) gsap.set(element, { height: 0, autoAlpha: 0 });
        gsap.to(element, {
          ...ENTER,
          height: 'auto',
          autoAlpha: 1,
          clearProps: 'height,opacity,visibility,overflow',
        });
      } else {
        gsap.to(element, { ...EXIT, height: 0, autoAlpha: 0, onComplete: () => setPresent(false) });
      }
    },
    { dependencies: [open] },
  );

  if (!present) return null;
  return (
    // While closing, the content is still visible but must no longer be focusable or announced.
    <div ref={ref} className={className} inert={!open}>
      {children}
    </div>
  );
}
