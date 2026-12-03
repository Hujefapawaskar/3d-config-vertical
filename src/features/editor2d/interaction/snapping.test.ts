import { describe, expect, it } from 'vitest';
import { clampToPanel, constrainCenter, panelSnapTargets, sameGuides } from './snapping';

const PANEL = { width: 2000, height: 1500 };

describe('panelSnapTargets', () => {
  it('merges the centre line and the centroid when they are the same line', () => {
    expect(panelSnapTargets(PANEL, [1000.4, 900])).toEqual({ x: [1000], y: [900] });
    expect(panelSnapTargets(PANEL, [700, 900])).toEqual({ x: [1000, 700], y: [900] });
  });
});

describe('constrainCenter', () => {
  const targets = panelSnapTargets(PANEL, [1000, 900]);

  it('snaps each axis to a target within the tolerance and reports guides', () => {
    const { point, guides } = constrainCenter([1012, 893], PANEL, targets, 15);
    expect(point).toEqual([1000, 900]);
    expect(guides).toEqual([
      { axis: 'x', value: 1000 },
      { axis: 'y', value: 900 },
    ]);
  });

  it('leaves points outside the tolerance alone', () => {
    expect(constrainCenter([1030, 600], PANEL, targets, 15)).toEqual({ point: [1030, 600], guides: [] });
  });

  it('keeps the centre inside the panel bounding box', () => {
    expect(clampToPanel([-50, 4000], PANEL)).toEqual([0, 1500]);
    expect(constrainCenter([-50, 4000], PANEL, targets, 15).point).toEqual([0, 1500]);
  });
});

describe('sameGuides', () => {
  it('compares guides by value', () => {
    expect(sameGuides([{ axis: 'x', value: 1 }], [{ axis: 'x', value: 1 }])).toBe(true);
    expect(sameGuides([{ axis: 'x', value: 1 }], [{ axis: 'y', value: 1 }])).toBe(false);
    expect(sameGuides([], [{ axis: 'x', value: 1 }])).toBe(false);
  });
});
