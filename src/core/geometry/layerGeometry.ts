import type { Point2, Size2 } from '@/core/model/product';
import type { Layer } from '@/core/model/configuration';
import type { Bounds } from '@/core/geometry/polygon';

/**
 * Geometry of a design element as a rotated rectangle centered on (layer.x, layer.y).
 * The box size is passed in (images store it, text measures it – see rendering/layerBox).
 */

type Placed = Pick<Layer, 'x' | 'y' | 'rotation'>;

/** Point in the layer's local (unrotated, centered) frame. */
export function toLayerLocal(layer: Placed, [px, py]: Point2): Point2 {
  const r = (-layer.rotation * Math.PI) / 180;
  const dx = px - layer.x;
  const dy = py - layer.y;
  return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
}

export function layerContainsPoint(layer: Placed, box: Size2, point: Point2, tolerance = 0): boolean {
  const [lx, ly] = toLayerLocal(layer, point);
  return Math.abs(lx) <= box.width / 2 + tolerance && Math.abs(ly) <= box.height / 2 + tolerance;
}

/** Corners of the rotated box, clockwise from top-left, in design millimeters. */
export function layerCorners(layer: Placed, box: Size2): Point2[] {
  const r = (layer.rotation * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const hw = box.width / 2;
  const hh = box.height / 2;
  const local: Point2[] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return local.map(([x, y]) => [layer.x + x * cos - y * sin, layer.y + x * sin + y * cos]);
}

export function layerBounds(layer: Placed, box: Size2): Bounds {
  const corners = layerCorners(layer, box);
  return {
    minX: Math.min(...corners.map((c) => c[0])),
    minY: Math.min(...corners.map((c) => c[1])),
    maxX: Math.max(...corners.map((c) => c[0])),
    maxY: Math.max(...corners.map((c) => c[1])),
  };
}

/** Topmost unlocked layer under `point` (layers are ordered bottom → top). */
export function topmostLayerAt<T extends Layer>(
  layers: readonly T[],
  point: Point2,
  boxOf: (layer: T) => Size2,
  tolerance = 0,
): T | undefined {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (!layer.locked && layerContainsPoint(layer, boxOf(layer), point, tolerance)) return layer;
  }
  return undefined;
}
