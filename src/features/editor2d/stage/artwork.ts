import type { Configuration, SectionDesign } from '@/core/model/configuration';
import type { Point2, Size2 } from '@/core/model/product';
import { drawSectionArtwork, tracePolygon } from '@/core/rendering/drawSection';
import { createImageLookup } from '@/core/rendering/imageCache';
import type { Ctx2D, ImageLookup } from '@/core/rendering/types';

/**
 * Artwork painters of the 2D editor. Elements are drawn ONLY through the shared renderer
 * (drawSectionArtwork → drawLayer → drawLayerContent), the same code that paints the 3D
 * texture and the PDF, so the three views stay pixel-consistent.
 */

/** A panel's design space: its size and printable outline, both in millimetres. */
export interface PanelShape {
  size: Size2;
  outline: Point2[];
}

/** Opacity of the parts of elements that fall outside the printable shape. */
export const OUTSIDE_GHOST_OPACITY = 0.25;

/** How far (in panel sizes) the outside region extends: beyond anything a zoomed-out view shows. */
const OUTSIDE_EXTENT = 20;

const lookups = new WeakMap<Configuration['assets'], ImageLookup>();

/** Image lookup memoized per assets table (a new table is created whenever an asset is added). */
export function imageLookupFor(assets: Configuration['assets']): ImageLookup {
  let lookup = lookups.get(assets);
  if (!lookup) {
    lookup = createImageLookup(assets);
    lookups.set(assets, lookup);
  }
  return lookup;
}

/** Every element, faded, but only where it falls OUTSIDE the panel: that part will not be printed. */
export function paintOutsideGhost(
  ctx: Ctx2D,
  design: SectionDesign,
  panel: PanelShape,
  images: ImageLookup,
): void {
  const { width, height } = panel.size;
  const span = OUTSIDE_EXTENT * 2 + 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-width * OUTSIDE_EXTENT, -height * OUTSIDE_EXTENT, width * span, height * span);
  tracePolygon(ctx, panel.outline);
  ctx.clip('evenodd');
  ctx.globalAlpha *= OUTSIDE_GHOST_OPACITY;
  drawSectionArtwork(ctx, design, panel.size, images, { background: false });
  ctx.restore();
}

/** The printed artwork: every element clipped to the panel's true shape, as on the tent and in the PDF. */
export function paintPrintedArtwork(
  ctx: Ctx2D,
  design: SectionDesign,
  panel: PanelShape,
  images: ImageLookup,
): void {
  ctx.save();
  ctx.beginPath();
  tracePolygon(ctx, panel.outline);
  ctx.clip();
  drawSectionArtwork(ctx, design, panel.size, images, { background: false });
  ctx.restore();
}
