import type { Point2, Size2 } from '@/core/model/product';

/** A line the dragged element's centre snapped to: `x` = vertical line, `y` = horizontal line (mm). */
export interface SnapGuide {
  axis: 'x' | 'y';
  value: number;
}

/** Coordinates (mm) an element centre snaps to, per axis. */
export interface SnapTargets {
  x: readonly number[];
  y: readonly number[];
}

/** Closer than this, two targets are the same line (no twin guides on symmetric panels). */
const SAME_LINE_MM = 1;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A panel's snap targets: its vertical centre line and the centroid of its printable shape. */
export function panelSnapTargets(size: Size2, centroid: Point2): SnapTargets {
  const centerX = size.width / 2;
  const x = Math.abs(centroid[0] - centerX) < SAME_LINE_MM ? [centerX] : [centerX, centroid[0]];
  return { x, y: [centroid[1]] };
}

/** Element centres stay within the panel's bounding box, so nothing can be lost off-panel. */
export function clampToPanel([x, y]: Point2, panel: Size2): Point2 {
  return [clamp(x, 0, panel.width), clamp(y, 0, panel.height)];
}

function nearestTarget(value: number, targets: readonly number[], tolerance: number): number | null {
  let nearest: number | null = null;
  let nearestDistance = tolerance;
  for (const target of targets) {
    const distance = Math.abs(target - value);
    if (distance <= nearestDistance) {
      nearest = target;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * Where a dragged element's centre may go: inside the panel's bounding box, snapped per axis
 * to the nearest target within `tolerance` (mm – callers convert it from screen pixels).
 */
export function constrainCenter(
  point: Point2,
  panel: Size2,
  targets: SnapTargets,
  tolerance: number,
): { point: Point2; guides: SnapGuide[] } {
  const [x, y] = clampToPanel(point, panel);
  const snappedX = nearestTarget(x, targets.x, tolerance);
  const snappedY = nearestTarget(y, targets.y, tolerance);
  const guides: SnapGuide[] = [];
  if (snappedX !== null) guides.push({ axis: 'x', value: snappedX });
  if (snappedY !== null) guides.push({ axis: 'y', value: snappedY });
  return { point: [snappedX ?? x, snappedY ?? y], guides };
}

export function sameGuides(a: readonly SnapGuide[], b: readonly SnapGuide[]): boolean {
  return (
    a.length === b.length && a.every((guide, i) => guide.axis === b[i].axis && guide.value === b[i].value)
  );
}
