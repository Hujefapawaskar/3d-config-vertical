import type { RefObject } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

/**
 * A subtle fade-and-rise when the element mounts, drawing the eye to controls that just
 * appeared (e.g. the properties of a newly selected element). Only opacity and transform
 * are animated – never visibility – so the content is focusable while it fades in.
 */
export function useEntranceAnimation(ref: RefObject<HTMLElement | null>): void {
  useGSAP(
    () => {
      if (!ref.current || prefersReducedMotion()) return;
      gsap.from(ref.current, {
        opacity: 0,
        y: 6,
        duration: 0.22,
        ease: 'power2.out',
        clearProps: 'opacity,transform',
      });
    },
    { scope: ref },
  );
}
