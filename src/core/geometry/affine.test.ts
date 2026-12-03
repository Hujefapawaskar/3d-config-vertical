import { describe, expect, it } from 'vitest';
import {
  IDENTITY,
  applyAffine,
  composeAffine,
  invertAffine,
  rotateAffine,
  scaleAffine,
  translateAffine,
} from '@/core/geometry/affine';
import type { Affine2D, Point2 } from '@/core/model/product';

const expectPoint = ([x, y]: Point2, [ex, ey]: Point2) => {
  expect(x).toBeCloseTo(ex, 9);
  expect(y).toBeCloseTo(ey, 9);
};

/** Rotation, non-uniform scale, shear and translation all at once. */
const general: Affine2D = composeAffine(
  translateAffine(12, -7),
  composeAffine(rotateAffine(33), composeAffine([1, 0, 0.4, 1, 0, 0], scaleAffine(2, 0.5))),
);

describe('applyAffine', () => {
  it('leaves points unchanged under the identity', () => {
    expect(applyAffine(IDENTITY, [3, -4])).toEqual([3, -4]);
  });

  it('uses canvas order: x′ = a·x + c·y + e, y′ = b·x + d·y + f', () => {
    expect(applyAffine([1, 2, 3, 4, 5, 6], [10, 100])).toEqual([1 * 10 + 3 * 100 + 5, 2 * 10 + 4 * 100 + 6]);
  });
});

describe('composeAffine', () => {
  it('applies the inner transform first', () => {
    const scaleThenMove = composeAffine(translateAffine(10, 5), scaleAffine(2));
    const moveThenScale = composeAffine(scaleAffine(2), translateAffine(10, 5));
    expect(applyAffine(scaleThenMove, [1, 1])).toEqual([12, 7]);
    expect(applyAffine(moveThenScale, [1, 1])).toEqual([22, 12]);
  });

  it('equals applying both transforms in sequence', () => {
    const inner = composeAffine(rotateAffine(-20), scaleAffine(3, 2));
    const point: Point2 = [4, 9];
    expectPoint(
      applyAffine(composeAffine(general, inner), point),
      applyAffine(general, applyAffine(inner, point)),
    );
  });
});

describe('invertAffine', () => {
  it.each<[string, Affine2D]>([
    ['translation', translateAffine(5, -3)],
    ['rotation', rotateAffine(71)],
    ['non-uniform scale', scaleAffine(4, 0.25)],
    ['general transform', general],
  ])('round-trips points through a %s', (_name, transform) => {
    const inverse = invertAffine(transform);
    for (const point of [
      [0, 0],
      [1, 2],
      [-35.5, 1000],
    ] as Point2[]) {
      expectPoint(applyAffine(inverse, applyAffine(transform, point)), point);
      expectPoint(applyAffine(transform, applyAffine(inverse, point)), point);
    }
    composeAffine(inverse, transform).forEach((value, i) => expect(value).toBeCloseTo(IDENTITY[i], 9));
  });

  it('refuses a singular transform', () => {
    expect(() => invertAffine([1, 2, 2, 4, 0, 0])).toThrow(/not invertible/);
    expect(() => invertAffine(scaleAffine(0, 1))).toThrow(/not invertible/);
  });
});

describe('rotateAffine', () => {
  it('turns clockwise on screen (y points down): right becomes down', () => {
    expectPoint(applyAffine(rotateAffine(90), [1, 0]), [0, 1]);
    expectPoint(applyAffine(rotateAffine(90), [0, 1]), [-1, 0]);
  });

  it('preserves lengths', () => {
    const [x, y] = applyAffine(rotateAffine(37), [3, 4]);
    expect(Math.hypot(x, y)).toBeCloseTo(5, 12);
  });
});

describe('scaleAffine', () => {
  it('scales uniformly unless a second factor is given', () => {
    expect(applyAffine(scaleAffine(3), [2, 5])).toEqual([6, 15]);
    expect(applyAffine(scaleAffine(3, 0.5), [2, 5])).toEqual([6, 2.5]);
  });
});
