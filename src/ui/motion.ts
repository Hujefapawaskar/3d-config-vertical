import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

/**
 * Single entry point for UI motion: GSAP with its React hook registered once.
 *
 * Animations here are feedback, never information, so they are skipped entirely (not just
 * shortened) when the user asked the OS to reduce motion.
 */
gsap.registerPlugin(useGSAP);

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export { gsap, useGSAP };
