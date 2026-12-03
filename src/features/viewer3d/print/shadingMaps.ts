import type { Texture } from 'three';
import { createShadingMap } from '@/core/rendering/shading';

/**
 * Baked fabric shading (folds, seams, hem shadows) per GLB, derived once from the print
 * fabric's original base-colour texture. Keyed by model URL: GLBs are immutable assets.
 */
const shadingByModelUrl = new Map<string, HTMLCanvasElement>();

type DrawableImage = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

function isDrawableImage(image: unknown): image is DrawableImage {
  return (
    image instanceof ImageBitmap || image instanceof HTMLImageElement || image instanceof HTMLCanvasElement
  );
}

export function shadingMapFor(modelUrl: string, sourceMap: Texture | null): HTMLCanvasElement | null {
  const cached = shadingByModelUrl.get(modelUrl);
  if (cached) return cached;
  const image: unknown = sourceMap?.image;
  if (!isDrawableImage(image)) return null;
  const shading = createShadingMap(image);
  shadingByModelUrl.set(modelUrl, shading);
  return shading;
}
