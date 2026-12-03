import { RotateCcw } from 'lucide-react';
import { useMemo, useRef, type ReactNode } from 'react';
import { activeSelections } from '@/core/configuration/options';
import { useConfigurator, useConfiguratorActions, useProduct } from '@/core/store/hooks';
import { IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';
import { useMediaQuery } from '@/ui/useMediaQuery';

/** Frosted chip that stays readable over any part of the model. */
const CHIP = 'border border-line bg-surface/85 shadow-sm backdrop-blur';

/** Label of the selected option value that decides the 3D model, e.g. "8 × 8 ft". */
function useModelOptionLabel(): string | undefined {
  const product = useProduct();
  const options = useConfigurator((state) => state.configuration.options);
  return useMemo(
    () =>
      activeSelections(product, options)
        .flatMap(({ values }) => values)
        .find((value) => value.effects?.model)?.label,
    [product, options],
  );
}

/** One-line usage hint; fades in once the model is shown and out after the first interaction. */
function ViewerHint({ visible, children }: { visible: boolean; children: ReactNode }) {
  const hint = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      const vars = visible ? { autoAlpha: 1, y: 0 } : { autoAlpha: 0, y: 6 };
      if (prefersReducedMotion()) gsap.set(hint.current, vars);
      else
        gsap.to(hint.current, {
          ...vars,
          duration: visible ? 0.5 : 0.3,
          delay: visible ? 0.4 : 0,
          ease: 'power2.out',
        });
    },
    { dependencies: [visible] },
  );

  return (
    <div className="absolute inset-x-3 bottom-3 hidden justify-center @md:flex">
      <p
        ref={hint}
        className={cn(
          'text-ink-muted invisible rounded-full px-3 py-1.5 text-xs font-medium opacity-0',
          CHIP,
        )}
      >
        {children}
      </p>
    </div>
  );
}

/**
 * Controls over the canvas: size badge, reset view and the first-use hint. Hidden in small
 * viewers (a picture-in-picture card), where the layout provides its own controls.
 */
export function ViewerHud({ hintVisible }: { hintVisible: boolean }) {
  const actions = useConfiguratorActions();
  const sizeLabel = useModelOptionLabel();
  const touch = useMediaQuery('(pointer: coarse)');

  return (
    <div className="pointer-events-none absolute inset-0 hidden @xs:block">
      {sizeLabel && (
        <span
          className={cn(
            'font-display text-ink absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold',
            CHIP,
          )}
        >
          {sizeLabel}
        </span>
      )}
      <div className={cn('pointer-events-auto absolute top-3 right-3 rounded-lg', CHIP)}>
        <IconButton label="Reset view" size="sm" onClick={() => actions.focusCamera(null)}>
          <RotateCcw aria-hidden="true" className="size-4" />
        </IconButton>
      </div>
      <ViewerHint visible={hintVisible}>
        {touch ? 'Drag to rotate · Tap a panel to edit' : 'Drag to rotate · Click a panel to edit'}
      </ViewerHint>
    </div>
  );
}
