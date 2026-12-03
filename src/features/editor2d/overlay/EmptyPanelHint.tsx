import { ImagePlus } from 'lucide-react';
import { useRef } from 'react';
import { useConfigurator } from '@/core/store/hooks';
import { gsap, prefersReducedMotion, useGSAP } from '@/features/editor2d/motion';

/** Invitation shown on a panel without elements. */
export function EmptyPanelHint({ sectionId }: { sectionId: string }) {
  const empty = useConfigurator((state) => !state.configuration.sections[sectionId]?.layers.length);
  const hintRef = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      if (!empty || prefersReducedMotion()) return;
      gsap.from(hintRef.current, { autoAlpha: 0, y: 6, duration: 0.35, delay: 0.1, ease: 'power2.out' });
    },
    { dependencies: [empty, sectionId], scope: hintRef },
  );

  if (!empty) return null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
      <p
        ref={hintRef}
        role="status"
        className="bg-surface/95 text-ink-muted shadow-panel ring-line flex max-w-xs items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm ring-1"
      >
        <ImagePlus className="text-accent size-5 shrink-0" aria-hidden />
        Add text or upload a logo to start designing this panel
      </p>
    </div>
  );
}
