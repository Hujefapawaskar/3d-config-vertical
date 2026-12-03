import { describe, expect, it } from 'vitest';
import {
  layerBounds,
  layerContainsPoint,
  layerCorners,
  toLayerLocal,
  topmostLayerAt,
} from '@/core/geometry/layerGeometry';
import type { Layer } from '@/core/model/configuration';
import type { Point2, Size2 } from '@/core/model/product';
import { imageLayer, textLayer } from '@/test/fixtures';

/** A 100 × 20 mm box centred at (500, 300). */
const box: Size2 = { width: 100, height: 20 };
const placed = (rotation: number) => ({ x: 500, y: 300, rotation });

const expectPoints = (actual: Point2[], expected: Point2[]) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach(([x, y], i) => {
    expect(x).toBeCloseTo(expected[i][0], 9);
    expect(y).toBeCloseTo(expected[i][1], 9);
  });
};

describe('toLayerLocal', () => {
  it('is the offset from the centre for an unrotated element', () => {
    expect(toLayerLocal(placed(0), [530, 290])).toEqual([30, -10]);
  });

  it('undoes a clockwise rotation: below the centre is "right" after turning 90°', () => {
    expectPoints([toLayerLocal(placed(90), [500, 310])], [[10, 0]]);
    expectPoints([toLayerLocal(placed(90), [490, 300])], [[0, 10]]);
  });
});

describe('layerCorners', () => {
  it('lists the corners clockwise from the top-left', () => {
    expectPoints(layerCorners(placed(0), box), [
      [450, 290],
      [550, 290],
      [550, 310],
      [450, 310],
    ]);
  });

  it('rotates the box clockwise about its centre', () => {
    // After 90° the top-left corner (−50, −10) sits at (+10, −50) from the centre.
    expectPoints(layerCorners(placed(90), box), [
      [510, 250],
      [510, 350],
      [490, 350],
      [490, 250],
    ]);
  });
});

describe('layerContainsPoint', () => {
  it('follows the rotation of the element', () => {
    expect(layerContainsPoint(placed(0), box, [540, 300])).toBe(true);
    expect(layerContainsPoint(placed(0), box, [500, 340])).toBe(false);
    expect(layerContainsPoint(placed(90), box, [540, 300])).toBe(false);
    expect(layerContainsPoint(placed(90), box, [500, 340])).toBe(true);
  });

  it('includes the edges and widens by the tolerance', () => {
    expect(layerContainsPoint(placed(0), box, [550, 300])).toBe(true);
    expect(layerContainsPoint(placed(0), box, [555, 300])).toBe(false);
    expect(layerContainsPoint(placed(0), box, [555, 300], 6)).toBe(true);
  });
});

describe('layerBounds', () => {
  it('is the axis-aligned box around the rotated element', () => {
    const quarterTurn = layerBounds(placed(90), box);
    expect(quarterTurn.minX).toBeCloseTo(490, 9);
    expect(quarterTurn.maxX).toBeCloseTo(510, 9);
    expect(quarterTurn.minY).toBeCloseTo(250, 9);
    expect(quarterTurn.maxY).toBeCloseTo(350, 9);

    const diagonal = layerBounds(placed(45), box);
    const halfExtent = (box.width + box.height) / 2 / Math.SQRT2;
    expect(diagonal.maxX - diagonal.minX).toBeCloseTo(2 * halfExtent, 9);
    expect(diagonal.maxY - diagonal.minY).toBeCloseTo(2 * halfExtent, 9);
  });
});

describe('topmostLayerAt', () => {
  const bottom = imageLayer({ id: 'bottom', width: 400, height: 200 });
  const top = textLayer({ id: 'top' });
  const boxOf = (layer: Layer): Size2 => (layer.type === 'image' ? layer : { width: 120, height: 40 });

  it('picks the last (topmost) element under the point', () => {
    expect(topmostLayerAt([bottom, top], [500, 300], boxOf)?.id).toBe('top');
    expect(topmostLayerAt([bottom, top], [650, 300], boxOf)?.id).toBe('bottom');
  });

  it('skips locked elements and reports misses', () => {
    expect(topmostLayerAt([bottom, { ...top, locked: true }], [500, 300], boxOf)?.id).toBe('bottom');
    expect(topmostLayerAt([{ ...bottom, locked: true }], [500, 300], boxOf)).toBeUndefined();
    expect(topmostLayerAt([bottom, top], [5, 5], boxOf)).toBeUndefined();
  });
});
