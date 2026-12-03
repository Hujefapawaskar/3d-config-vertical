import type { ImageAsset, ImageLayer } from '@/core/model/configuration';
import { MM_PER_INCH } from '@/lib/units';

/**
 * Print-resolution check for image elements. Large-format fabric is viewed from a
 * distance, so ~100 DPI is excellent and anything under ~50 DPI looks soft.
 */
export type PrintQuality = 'good' | 'fair' | 'poor';

/** Pixels per printed inch of an image element (Infinity for vector artwork). */
export function effectiveDpi(layer: Pick<ImageLayer, 'width'>, asset: ImageAsset): number {
  if (asset.mimeType === 'image/svg+xml') return Infinity;
  const pixels = asset.originalWidth ?? asset.width;
  return pixels / (layer.width / MM_PER_INCH);
}

export function printQuality(dpi: number): PrintQuality {
  if (dpi >= 100) return 'good';
  if (dpi >= 50) return 'fair';
  return 'poor';
}
