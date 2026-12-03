import { useProgress } from '@react-three/drei';
import { useRef } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';
import { Spinner } from '@/ui/Spinner';

/**
 * Covers the stage while a model downloads – the first one, or a size not loaded yet –
 * with the download progress of the 3D assets. Fades out once the model is on screen.
 */
export function LoadingOverlay({ visible }: { visible: boolean }) {
  const overlay = useRef<HTMLDivElement>(null);
  const percent = Math.round(useProgress((state) => state.progress));

  useGSAP(
    () => {
      const vars = { autoAlpha: visible ? 1 : 0 };
      if (prefersReducedMotion()) gsap.set(overlay.current, vars);
      else gsap.to(overlay.current, { ...vars, duration: visible ? 0.2 : 0.5, ease: 'power1.out' });
    },
    { dependencies: [visible] },
  );

  return (
    <div ref={overlay} className="bg-stage/70 absolute inset-0 z-10 grid place-items-center backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="text-accent size-6" label="Loading the 3D preview" />
        <div className="hidden flex-col items-center gap-2 @xs:flex">
          <p className="text-ink-muted text-sm font-medium">Preparing your 3D preview…</p>
          <div
            role="progressbar"
            aria-label="3D preview download"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="bg-line h-1 w-40 overflow-hidden rounded-full"
          >
            <div
              className="bg-accent h-full rounded-full transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
