import type { Layer } from '@/core/model/configuration';
import type { Size2 } from '@/core/model/product';
import { drawTextContent, layoutText } from '@/core/rendering/text';
import type { Ctx2D, ImageLookup } from '@/core/rendering/types';

/** Size of an element's box in millimeters (images store it, text is measured). */
export function getLayerBox(layer: Layer): Size2 {
  if (layer.type === 'image') return { width: layer.width, height: layer.height };
  const layout = layoutText(layer);
  return { width: layout.width, height: layout.height };
}

/**
 * Draws an element's content centered on the origin, unrotated and fully opaque.
 * The Konva editor calls this inside a node that already applies position, rotation and
 * opacity; `drawLayer` below applies them itself for the atlas/PDF renderers.
 */
export function drawLayerContent(ctx: Ctx2D, layer: Layer, images: ImageLookup): void {
  if (layer.type === 'text') {
    drawTextContent(ctx, layer);
    return;
  }
  const { width, height } = layer;
  const image = images(layer.assetId);
  if (image) {
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    return;
  }
  // Still loading: a neutral placeholder of the right size keeps layout stable.
  ctx.save();
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.restore();
}

/** Draws an element in section design space (millimeters). */
export function drawLayer(ctx: Ctx2D, layer: Layer, images: ImageLookup): void {
  ctx.save();
  ctx.translate(layer.x, layer.y);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha *= layer.opacity;
  drawLayerContent(ctx, layer, images);
  ctx.restore();
}
