import { useMemo } from 'react';
import { getEmbedContext } from '@/services/embed/bridge';
import { cn } from '@/ui/cn';
import { useMediaQuery } from '@/ui/useMediaQuery';

/** Stage and sidebar sit side by side from Tailwind's `lg` breakpoint. */
export const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export interface ShellLayout {
  isDesktop: boolean;
  /** Inside a storefront iframe whose height follows the content (auto-resize protocol). */
  embedded: boolean;
}

export function useShellLayout(): ShellLayout {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);
  return useMemo(() => ({ isDesktop, embedded: getEmbedContext().embedded }), [isDesktop]);
}

export interface ShellClasses {
  root: string;
  main: string;
  stage: string;
  /** Where notifications appear: never over the price and Add to cart. */
  toaster: string;
}

/**
 * Sizing of the shell regions, in one place because of the embedding rule: a standalone
 * page fills the viewport, while an embedded one must use fixed heights – its iframe grows
 * with the content, so viewport units would feed back into the iframe height forever.
 */
export function shellClasses({ isDesktop, embedded }: ShellLayout): ShellClasses {
  if (isDesktop) {
    return {
      root: cn('flex flex-col overflow-hidden', embedded ? 'h-[860px]' : 'h-dvh'),
      main: 'grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]',
      stage: 'min-h-0',
      // Bottom-right corner of the stage, just left of the sidebar (400px / 440px wide).
      toaster: 'right-[416px] bottom-4 xl:right-[456px]',
    };
  }
  return {
    root: cn('flex flex-col', !embedded && 'min-h-dvh'),
    main: 'flex flex-1 flex-col',
    stage: embedded ? 'h-[440px]' : 'h-[56svh] min-h-80',
    // Centred just above the sticky checkout bar.
    toaster: 'inset-x-0 mx-auto bottom-[calc(5.5rem+env(safe-area-inset-bottom))]',
  };
}
