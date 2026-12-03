import { applyAffine } from '@/core/geometry/affine';
import type { SectionDesign } from '@/core/model/configuration';
import type { Affine2D, Point2, Size2 } from '@/core/model/product';
import { drawLayer } from '@/core/rendering/drawLayer';
import type { Ctx2D, ImageLookup } from '@/core/rendering/types';

/** Adds a closed polygon to the current path, optionally transforming its points. */
export function tracePolygon(ctx: Ctx2D, polygon: readonly Point2[], transform?: Affine2D): void {
  polygon.forEach((point, index) => {
    const [x, y] = transform ? applyAffine(transform, point) : point;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/**
 * Draws a panel's artwork in its design space (millimeters, origin top-left).
 * The caller sets the context transform (screen, texture atlas or export canvas) and
 * any clipping – this function only knows about design space.
 */
export function drawSectionArtwork(
  ctx: Ctx2D,
  design: SectionDesign,
  size: Size2,
  images: ImageLookup,
  { background = true }: { background?: boolean } = {},
): void {
  if (background) {
    ctx.fillStyle = design.background;
    ctx.fillRect(0, 0, size.width, size.height);
  }
  for (const layer of design.layers) drawLayer(ctx, layer, images);
}
