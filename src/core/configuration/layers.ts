import { fitRectInPolygon, polygonCentroid } from '@/core/geometry/polygon';
import type { ImageAsset, ImageLayer, Layer, TextLayer } from '@/core/model/configuration';
import type { Point2, Size2 } from '@/core/model/product';
import type { SectionContext } from '@/core/configuration/sections';
import { createId } from '@/lib/ids';

/** Factories and pure transformations for design elements. */

/** Where new elements go: the panel's centroid (lower third of a triangular peak). */
export function defaultPlacementCenter(context: Pick<SectionContext, 'outline'>): Point2 {
  return polygonCentroid(context.outline);
}

/**
 * New image element: centered in the panel, as large as fits inside the panel shape
 * (70% of the maximum), aspect ratio taken from the image itself.
 */
export function createImageLayer(
  asset: ImageAsset,
  context: Pick<SectionContext, 'outline' | 'size'>,
): ImageLayer {
  const aspect = asset.width / asset.height;
  const center = defaultPlacementCenter(context);
  const fit = fitRectInPolygon(context.outline, center, aspect, context.size.width);
  const width = Math.max(fit.width * 0.7, 1);
  return {
    id: createId('lyr'),
    type: 'image',
    name: asset.name,
    assetId: asset.id,
    x: center[0],
    y: center[1],
    width,
    height: width / aspect,
    rotation: 0,
    opacity: 1,
    locked: false,
  };
}

/** Rough text width estimate (em units) used only to choose a sensible initial font size. */
function estimateTextAspect(text: string): number {
  const lines = text.split('\n');
  const longest = Math.max(...lines.map((line) => line.length), 1);
  return (longest * 0.6) / (lines.length * 1.2);
}

export function createTextLayer(
  context: Pick<SectionContext, 'outline' | 'size'>,
  init: Partial<Omit<TextLayer, 'id' | 'type'>> & Pick<TextLayer, 'fontFamily'>,
): TextLayer {
  const text = init.text ?? 'Your text';
  const center = defaultPlacementCenter(context);
  const aspect = estimateTextAspect(text);
  const fit = fitRectInPolygon(context.outline, center, aspect, context.size.width);
  const lines = text.split('\n').length;
  const fontSize = init.fontSize ?? Math.max((fit.height * 0.75) / (lines * 1.2), 5);
  return {
    id: createId('lyr'),
    type: 'text',
    name: text.split('\n')[0].slice(0, 40) || 'Text',
    text,
    fontFamily: init.fontFamily,
    fontWeight: init.fontWeight ?? 700,
    italic: init.italic ?? false,
    fontSize,
    color: init.color ?? '#ffffff',
    align: init.align ?? 'center',
    x: init.x ?? center[0],
    y: init.y ?? center[1],
    rotation: init.rotation ?? 0,
    opacity: init.opacity ?? 1,
    locked: init.locked ?? false,
  };
}

/** Uniformly resizes an element (images: both edges; text: font size). Never distorts. */
export function scaleLayer<T extends Layer>(layer: T, factor: number): T {
  if (layer.type === 'image') {
    return { ...layer, width: layer.width * factor, height: layer.height * factor };
  }
  return { ...layer, fontSize: layer.fontSize * factor };
}

/**
 * Maps elements from one panel size to another (e.g. when the tent size changes):
 * positions keep their relative placement, sizes scale uniformly by the smaller axis
 * ratio so nothing is stretched and nothing that fitted before overflows afterwards.
 */
export function rescaleLayers(layers: readonly Layer[], from: Size2, to: Size2): Layer[] {
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  const uniform = Math.min(sx, sy);
  return layers.map((layer) => ({ ...scaleLayer(layer, uniform), x: layer.x * sx, y: layer.y * sy }));
}

/** Copy of an element with a fresh id (optionally nudged so the copy is visible). */
export function cloneLayer<T extends Layer>(layer: T, offset: Point2 = [0, 0]): T {
  return { ...layer, id: createId('lyr'), x: layer.x + offset[0], y: layer.y + offset[1] };
}
