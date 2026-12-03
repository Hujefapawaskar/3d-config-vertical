import { describe, expect, it } from 'vitest';
import {
  fitRectInPolygon,
  insetPolygon,
  pointInPolygon,
  polygonBounds,
  polygonCentroid,
  scalePolygon,
  signedPolygonArea,
  simplifyCollinear,
} from '@/core/geometry/polygon';
import type { Point2 } from '@/core/model/product';

const square: Point2[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
const rightTriangle: Point2[] = [
  [0, 0],
  [100, 0],
  [0, 100],
];
/** A "U": two arms joined at the bottom, with a notch between x = 3 and x = 7 above y = 8. */
const uShape: Point2[] = [
  [0, 0],
  [3, 0],
  [3, 8],
  [7, 8],
  [7, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

const reversed = (polygon: Point2[]) => [...polygon].reverse();

function distanceToLine([px, py]: Point2, [ax, ay]: Point2, [bx, by]: Point2): number {
  return Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / Math.hypot(bx - ax, by - ay);
}

function expectPoints(actual: Point2[], expected: Point2[], digits = 6) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach(([x, y], i) => {
    expect(x).toBeCloseTo(expected[i][0], digits);
    expect(y).toBeCloseTo(expected[i][1], digits);
  });
}

describe('pointInPolygon', () => {
  it('tells inside from outside', () => {
    expect(pointInPolygon([50, 50], square)).toBe(true);
    expect(pointInPolygon([150, 50], square)).toBe(false);
    expect(pointInPolygon([50, -1], square)).toBe(false);
  });

  it('handles concave outlines: the notch of a U is outside', () => {
    expect(pointInPolygon([5, 4], uShape)).toBe(false);
    expect(pointInPolygon([1.5, 4], uShape)).toBe(true);
    expect(pointInPolygon([8.5, 4], uShape)).toBe(true);
    expect(pointInPolygon([5, 9], uShape)).toBe(true);
  });

  it('does not depend on the winding', () => {
    expect(pointInPolygon([5, 4], reversed(uShape))).toBe(false);
    expect(pointInPolygon([5, 9], reversed(uShape))).toBe(true);
  });
});

describe('polygonBounds', () => {
  it('returns the extreme coordinates', () => {
    expect(polygonBounds(uShape)).toEqual({ minX: 0, minY: 0, maxX: 10, maxY: 10 });
    expect(
      polygonBounds([
        [-3, 4],
        [5, -2],
        [1, 9],
      ]),
    ).toEqual({ minX: -3, minY: -2, maxX: 5, maxY: 9 });
  });
});

describe('polygonCentroid', () => {
  it('finds the centre of a rectangle and the vertex mean of a triangle', () => {
    expect(polygonCentroid(square)).toEqual([50, 50]);
    expectPoints(
      [
        polygonCentroid([
          [0, 0],
          [6, 0],
          [0, 3],
        ]),
      ],
      [[2, 1]],
    );
  });

  it('weights by area (an L-shape is not its vertex mean)', () => {
    // A 4×1 bar (centroid 2, 0.5) plus a 1×3 leg (centroid 0.5, 2.5): (9.5 / 7, 9.5 / 7).
    const lShape: Point2[] = [
      [0, 0],
      [4, 0],
      [4, 1],
      [1, 1],
      [1, 4],
      [0, 4],
    ];
    expectPoints([polygonCentroid(lShape)], [[9.5 / 7, 9.5 / 7]]);
    expectPoints([polygonCentroid(reversed(lShape))], [[9.5 / 7, 9.5 / 7]]);
  });

  it('falls back to the bounding-box centre for a degenerate polygon', () => {
    expect(
      polygonCentroid([
        [0, 0],
        [1, 1],
        [2, 2],
      ]),
    ).toEqual([1, 1]);
  });
});

describe('signedPolygonArea', () => {
  it('returns the area, signed by the winding', () => {
    const rectangle: Point2[] = [
      [0, 0],
      [4, 0],
      [4, 2],
      [0, 2],
    ];
    expect(signedPolygonArea(rectangle)).toBe(8);
    expect(signedPolygonArea(reversed(rectangle))).toBe(-8);
    expect(Math.abs(signedPolygonArea(rightTriangle))).toBe(5000);
  });
});

describe('simplifyCollinear', () => {
  it('drops vertices in the middle of straight edges and keeps the corners', () => {
    const withMidpoints: Point2[] = [
      [0, 0],
      [5, 0],
      [10, 0],
      [10, 5],
      [10, 10],
      [0, 10],
    ];
    expect(simplifyCollinear(withMidpoints)).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]);
  });

  it('drops duplicate vertices and turns below ~2°, but keeps a real 5° corner', () => {
    expect(
      simplifyCollinear([
        [0, 0],
        [0, 0],
        [10, 0],
        [10, 10],
      ]),
    ).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
    ]);
    const almostStraight: Point2[] = [
      [0, 0],
      [50, 0.5],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    expect(simplifyCollinear(almostStraight)).toHaveLength(4);
    const slightCorner: Point2[] = [
      [0, 0],
      [50, 2.2],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    expect(simplifyCollinear(slightCorner)).toHaveLength(5);
  });

  it('never returns fewer than three vertices', () => {
    expect(
      simplifyCollinear([
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ]),
    ).toHaveLength(3);
  });
});

describe('insetPolygon', () => {
  it('moves every edge of a rectangle inward by the distance', () => {
    const strip: Point2[] = [
      [0, 0],
      [200, 0],
      [200, 50],
      [0, 50],
    ];
    expectPoints(insetPolygon(strip, 10), [
      [10, 10],
      [190, 10],
      [190, 40],
      [10, 40],
    ]);
  });

  it('insets inward whatever the winding', () => {
    // Corners follow the input order: (0,100) → (100,100) → (100,0) → (0,0).
    expectPoints(insetPolygon(reversed(square), 10), [
      [10, 90],
      [90, 90],
      [90, 10],
      [10, 10],
    ]);
  });

  it('keeps each inset corner at exactly the distance from both of its edges (triangle)', () => {
    const inset = insetPolygon(rightTriangle, 10);
    expectPoints(inset, [
      [10, 10],
      [100 - 10 * Math.SQRT2 - 10, 10],
      [10, 100 - 10 * Math.SQRT2 - 10],
    ]);
    inset.forEach((corner, i) => {
      const previous = rightTriangle[(i + 2) % 3];
      const next = rightTriangle[(i + 1) % 3];
      expect(distanceToLine(corner, previous, rightTriangle[i])).toBeCloseTo(10, 9);
      expect(distanceToLine(corner, rightTriangle[i], next)).toBeCloseTo(10, 9);
      expect(pointInPolygon(corner, rightTriangle)).toBe(true);
    });
  });

  it('returns [] when the inset of a strip collapses', () => {
    expect(
      insetPolygon(
        [
          [0, 0],
          [200, 0],
          [200, 50],
          [0, 50],
        ],
        24,
      ),
    ).toHaveLength(4);
    expect(
      insetPolygon(
        [
          [0, 0],
          [200, 0],
          [200, 50],
          [0, 50],
        ],
        30,
      ),
    ).toEqual([]);
  });

  // Past its inradius a triangle's offset lines cross into a 180°-rotated triangle with the
  // SAME winding that still lies inside the original: only the reversed edges reveal it.
  it('returns [] when the inset of a triangle passes its inradius', () => {
    // The triangle's inradius is (100 + 100 − 100·√2) / 2 ≈ 29.3.
    expect(insetPolygon(rightTriangle, 29)).toHaveLength(3);
    expect(insetPolygon(rightTriangle, 40)).toEqual([]);
  });
});

describe('scalePolygon', () => {
  it('maps normalized coordinates onto a size', () => {
    expect(
      scalePolygon(
        [
          [0, 0],
          [1, 0.5],
        ],
        { width: 200, height: 100 },
      ),
    ).toEqual([
      [0, 0],
      [200, 50],
    ]);
  });
});

describe('fitRectInPolygon', () => {
  it('keeps the requested aspect ratio and respects the maximum width', () => {
    const fit = fitRectInPolygon(square, [50, 50], 2, 1000);
    expect(fit.width).toBeCloseTo(100, 3);
    expect(fit.width / fit.height).toBeCloseTo(2, 12);
    expect(fitRectInPolygon(square, [50, 50], 2, 30).width).toBeCloseTo(30, 3);
  });

  it('finds the largest rectangle whose corners stay inside a triangle', () => {
    const center: Point2 = [25, 50];
    const { width, height } = fitRectInPolygon(rightTriangle, center, 1, 1000);
    const corners = (w: number, h: number): Point2[] => [
      [center[0] - w / 2, center[1] - h / 2],
      [center[0] + w / 2, center[1] - h / 2],
      [center[0] + w / 2, center[1] + h / 2],
      [center[0] - w / 2, center[1] + h / 2],
    ];
    expect(width).toBeGreaterThan(10);
    expect(corners(width, height).every((corner) => pointInPolygon(corner, rightTriangle))).toBe(true);
    expect(
      corners(width * 1.01, height * 1.01).every((corner) => pointInPolygon(corner, rightTriangle)),
    ).toBe(false);
  });

  it('returns an empty size when the centre is outside the polygon', () => {
    expect(fitRectInPolygon(uShape, [5, 4], 1, 10)).toEqual({ width: 0, height: 0 });
  });
});
