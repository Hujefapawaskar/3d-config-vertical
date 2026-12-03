import type { SectionDesign } from '@/core/model/configuration';
import type { Point2, Size2 } from '@/core/model/product';
import { drawSectionArtwork, tracePolygon } from '@/core/rendering/drawSection';
import type { ImageLookup } from '@/core/rendering/types';

export interface SectionImageOptions {
  /** Output width in pixels; height follows the panel aspect ratio. */
  pixelWidth: number;
  /** Draw the panel outline (proofs) – off for clean thumbnails. */
  outline?: boolean;
  /** Colour outside the panel shape; transparent by default. */
  outsideColor?: string;
}

/**
 * Renders one panel (background + artwork clipped to its true shape) into a standalone
 * canvas: section thumbnails, PDF proofs, print previews.
 */
export function renderSectionImage(
  design: SectionDesign,
  panel: { size: Size2; outline: readonly Point2[] },
  images: ImageLookup,
  { pixelWidth, outline = false, outsideColor }: SectionImageOptions,
): HTMLCanvasElement {
  const scale = pixelWidth / panel.size.width;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(pixelWidth));
  canvas.height = Math.max(1, Math.round(panel.size.height * scale));
  const ctx = canvas.getContext('2d')!;

  if (outsideColor) {
    ctx.fillStyle = outsideColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  ctx.save();
  ctx.beginPath();
  tracePolygon(ctx, panel.outline);
  ctx.clip();
  drawSectionArtwork(ctx, design, panel.size, images);
  ctx.restore();

  if (outline) {
    ctx.beginPath();
    tracePolygon(ctx, panel.outline);
    ctx.lineWidth = 1.5 / scale;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.stroke();
  }
  return canvas;
}
