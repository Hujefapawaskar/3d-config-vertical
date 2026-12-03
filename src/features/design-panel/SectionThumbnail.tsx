import { useLayoutEffect, useRef } from 'react';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { startSectionThumbnail } from '@/features/design-panel/thumbnailRenderer';
import { cn } from '@/ui/cn';

export interface SectionThumbnailProps {
  sectionId: string;
  /** Size comes from the caller; the panel is drawn contained and centred in this box. */
  className?: string;
  /** Raster width used for rendering (CSS size is set by className). */
  pixelWidth?: number;
}

/**
 * Live, crisp picture of one panel: its artwork clipped to the panel's true shape and
 * transparent outside it. Redraws happen imperatively (see startSectionThumbnail), so a
 * drag on the canvas never re-renders this component. Decorative: label the control.
 */
export function SectionThumbnail({ sectionId, className, pixelWidth = 240 }: SectionThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const store = useConfiguratorStoreApi();

  // Layout effect: the first picture is drawn before the browser paints an empty canvas.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    return canvas ? startSectionThumbnail(canvas, store, sectionId, pixelWidth) : undefined;
  }, [store, sectionId, pixelWidth]);

  return <canvas ref={canvasRef} aria-hidden className={cn('block object-contain', className)} />;
}
