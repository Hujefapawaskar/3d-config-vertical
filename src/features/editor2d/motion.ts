import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';

gsap.registerPlugin(useGSAP);

/** GSAP with the React plugin registered once for the editor's components. */
export { gsap, useGSAP };

/** Motion is decoration: it is skipped for people who asked their OS for less of it. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
