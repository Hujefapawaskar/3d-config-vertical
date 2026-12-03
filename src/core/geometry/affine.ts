import type { Affine2D, Point2 } from '@/core/model/product';

/** 2D affine helpers (canvas order [a, b, c, d, e, f]). Pure and allocation-light. */

export const IDENTITY: Affine2D = [1, 0, 0, 1, 0, 0];

export function applyAffine([a, b, c, d, e, f]: Affine2D, [x, y]: Point2): Point2 {
  return [a * x + c * y + e, b * x + d * y + f];
}

/** Returns `outer ∘ inner` (apply `inner` first, then `outer`). */
export function composeAffine(outer: Affine2D, inner: Affine2D): Affine2D {
  const [a1, b1, c1, d1, e1, f1] = outer;
  const [a2, b2, c2, d2, e2, f2] = inner;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function invertAffine([a, b, c, d, e, f]: Affine2D): Affine2D {
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) throw new Error('Affine transform is not invertible');
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

export function scaleAffine(scaleX: number, scaleY = scaleX): Affine2D {
  return [scaleX, 0, 0, scaleY, 0, 0];
}

export function translateAffine(x: number, y: number): Affine2D {
  return [1, 0, 0, 1, x, y];
}

/** Rotation by `degrees` clockwise in a y-down space (canvas convention). */
export function rotateAffine(degrees: number): Affine2D {
  const r = (degrees * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [cos, sin, -sin, cos, 0, 0];
}
