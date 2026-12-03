import type Konva from 'konva';
import type { Layer, LayerPatch } from '@/core/model/configuration';
import { getLayerBox } from '@/core/rendering/drawLayer';

/**
 * Konva attributes of an element's interaction proxy: the element's box (millimetres),
 * centred on the element's position so Konva's rotation turns it around its centre.
 */
export function proxyAttrs(layer: Layer) {
  const box = getLayerBox(layer);
  return {
    x: layer.x,
    y: layer.y,
    rotation: layer.rotation,
    width: box.width,
    height: box.height,
    offsetX: box.width / 2,
    offsetY: box.height / 2,
  };
}

/**
 * Store patch for an element scaled uniformly by `factor`. Images only get a new width: the
 * store derives the height from their aspect ratio, so artwork can never be distorted.
 */
export function resizePatch(layer: Layer, factor: number): LayerPatch {
  return layer.type === 'image' ? { width: layer.width * factor } : { fontSize: layer.fontSize * factor };
}

/** Smallest uniform scale factor an element accepts, from the same floors the store enforces. */
export function minScaleFactor(layer: Layer, minElementMm: number): number {
  return layer.type === 'image'
    ? minElementMm / Math.min(layer.width, layer.height)
    : minElementMm / 4 / layer.fontSize;
}

/**
 * Transformer bound (boxes in stage pixels): never flipped, never shrunk below `minScale`, the
 * scale at which the element reaches its minimum printable size. Growing is always allowed.
 */
export function boundResize(oldBox: Konva.Box, newBox: Konva.Box, minScale: number): Konva.Box {
  if (newBox.width <= 0 || newBox.height <= 0) return oldBox;
  const scale = newBox.width / oldBox.width;
  if (scale >= 1 || scale >= minScale) return newBox;
  if (minScale >= 1) return oldBox;
  // A uniform resize keeps one point fixed (the opposite corner, or the centre with Alt). Stop
  // exactly at the minimum around that point, rather than refusing a fast pointer's whole step.
  const fixedX = (newBox.x - scale * oldBox.x) / (1 - scale);
  const fixedY = (newBox.y - scale * oldBox.y) / (1 - scale);
  return {
    x: fixedX + (oldBox.x - fixedX) * minScale,
    y: fixedY + (oldBox.y - fixedY) * minScale,
    width: oldBox.width * minScale,
    height: oldBox.height * minScale,
    rotation: oldBox.rotation,
  };
}

/** Rotation wrapped into (-180°, 180°]. */
export function wrapRotation(degrees: number): number {
  const wrapped = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** Rotation in (-180°, 180°], without the float noise of Konva's matrix decomposition (45.0000001° → 45°). */
export function normalizeRotation(degrees: number): number {
  const rounded = Math.round(wrapRotation(degrees) * 100) / 100;
  return rounded === -180 ? 180 : rounded;
}
