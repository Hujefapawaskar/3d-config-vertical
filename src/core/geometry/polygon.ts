import type { Point2, Size2 } from '@/core/model/product';

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Even–odd ray casting. Works for the concave, curved panel outlines. */
export function pointInPolygon([x, y]: Point2, polygon: readonly Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const crosses = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function polygonBounds(polygon: readonly Point2[]): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of polygon) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

/** Area-weighted centroid of a simple polygon. */
export function polygonCentroid(polygon: readonly Point2[]): Point2 {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [x0, y0] = polygon[j];
    const [x1, y1] = polygon[i];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(area) < 1e-12) {
    const b = polygonBounds(polygon);
    return [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
  }
  return [cx / (3 * area), cy / (3 * area)];
}

/** Shoelace signed area (sign tells the winding; the magnitude is the area). */
export function signedPolygonArea(polygon: readonly Point2[]): number {
  let area = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    area += polygon[j][0] * polygon[i][1] - polygon[i][0] * polygon[j][1];
  }
  return area / 2;
}

/** Drops duplicate and nearly collinear vertices (turn angle below ~2°). */
export function simplifyCollinear(polygon: readonly Point2[], sinTolerance = 0.035): Point2[] {
  const points = [...polygon];
  let changed = true;
  while (changed && points.length > 3) {
    changed = false;
    for (let i = 0; i < points.length && points.length > 3; i++) {
      const a = points[(i - 1 + points.length) % points.length];
      const b = points[i];
      const c = points[(i + 1) % points.length];
      const abx = b[0] - a[0];
      const aby = b[1] - a[1];
      const bcx = c[0] - b[0];
      const bcy = c[1] - b[1];
      const lengths = Math.hypot(abx, aby) * Math.hypot(bcx, bcy);
      if (lengths < 1e-18 || Math.abs(abx * bcy - aby * bcx) < sinTolerance * lengths) {
        points.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return points;
}

/**
 * The polygon shrunk by `distance` on every edge (mitered corners): safe-area guides.
 * Meant for the tent's convex-ish panels; returns [] when the inset collapses.
 */
export function insetPolygon(polygon: readonly Point2[], distance: number): Point2[] {
  const points = simplifyCollinear(polygon);
  if (points.length < 3) return [];
  const winding = Math.sign(signedPolygonArea(points)) || 1;

  // Each edge moved inward along its normal, as (point, direction) lines.
  const lines = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const dx = (q[0] - p[0]) / length;
    const dy = (q[1] - p[1]) / length;
    const nx = -dy * winding;
    const ny = dx * winding;
    return { x: p[0] + nx * distance, y: p[1] + ny * distance, dx, dy };
  });

  const result = lines.map((line, i): Point2 => {
    const prev = lines[(i - 1 + lines.length) % lines.length];
    const cross = prev.dx * line.dy - prev.dy * line.dx;
    if (Math.abs(cross) < 1e-9) return [line.x, line.y];
    const t = ((line.x - prev.x) * line.dy - (line.y - prev.y) * line.dx) / cross;
    return [prev.x + prev.dx * t, prev.y + prev.dy * t];
  });

  // Edge i of the result lies on line i. Past the polygon's inner radius the edges turn around (a
  // triangle comes back rotated by 180°, inside the original and with the same winding). Short
  // edges of a detailed outline may flip locally while the inset as a whole is sound, so it has
  // collapsed when most of its perimeter runs against the edges it was moved from.
  let along = 0;
  let against = 0;
  result.forEach((point, i) => {
    const next = result[(i + 1) % result.length];
    const projection = (next[0] - point[0]) * lines[i].dx + (next[1] - point[1]) * lines[i].dy;
    if (projection > 0) along += projection;
    else against -= projection;
  });
  const collapsed =
    against >= along ||
    Math.sign(signedPolygonArea(result)) !== winding ||
    result.some((point) => !pointInPolygon(point, points));
  return collapsed ? [] : result;
}

/** Scales a polygon given in normalized (0..1) coordinates to a concrete size. */
export function scalePolygon(polygon: readonly Point2[], size: Size2): Point2[] {
  return polygon.map(([x, y]) => [x * size.width, y * size.height]);
}

/**
 * Largest rectangle with the given aspect ratio (width / height), centered on `center`,
 * whose corners and edge midpoints all lie inside `polygon`. Used to auto-place new
 * elements inside non-rectangular panels (e.g. the triangular canopy peaks).
 */
export function fitRectInPolygon(
  polygon: readonly Point2[],
  center: Point2,
  aspect: number,
  maxWidth: number,
): Size2 {
  const fits = (width: number): boolean => {
    const hw = width / 2;
    const hh = width / aspect / 2;
    const [cx, cy] = center;
    const probes: Point2[] = [
      [cx - hw, cy - hh],
      [cx + hw, cy - hh],
      [cx + hw, cy + hh],
      [cx - hw, cy + hh],
      [cx, cy - hh],
      [cx, cy + hh],
      [cx - hw, cy],
      [cx + hw, cy],
    ];
    return probes.every((p) => pointInPolygon(p, polygon));
  };

  let lo = 0;
  let hi = maxWidth;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return { width: lo, height: lo / aspect };
}
