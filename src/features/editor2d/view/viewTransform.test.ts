import { describe, expect, it } from 'vitest';
import {
  clampPan,
  clampScale,
  fitView,
  MAX_ZOOM,
  MIN_ZOOM,
  NO_INSETS,
  screenToDesign,
  viewInsets,
  wheelZoomFactor,
  zoomAround,
} from './viewTransform';

const VIEWPORT = { width: 1000, height: 600 };
const PANEL = { width: 2400, height: 1600 };

describe('viewInsets', () => {
  it('keeps the full insets on roomy stages and shrinks them on phones', () => {
    expect(viewInsets(VIEWPORT)).toEqual({ top: 60, right: 28, bottom: 44, left: 48 });
    const phone = viewInsets({ width: 360, height: 300 });
    expect(phone.left).toBeCloseTo(36);
    expect(phone.right).toBeCloseTo(21);
  });

  it('never lets the overlay row or the dimension labels cover the panel', () => {
    const tiny = viewInsets({ width: 280, height: 200 });
    expect(tiny.top).toBe(56);
    expect(tiny.bottom).toBe(30);
    expect(tiny.left).toBe(30);
    expect(tiny.right).toBeCloseTo(16.8);
  });

  it('adds the overlay insets as they are', () => {
    const insets = viewInsets(VIEWPORT, { ...NO_INSETS, bottom: 196 });
    expect(insets.bottom).toBe(44 + 196);
    expect(insets.top).toBe(60);
  });
});

describe('fitView', () => {
  it('fits the panel uniformly and centres it in the room left by the insets', () => {
    const insets = viewInsets(VIEWPORT);
    const view = fitView(VIEWPORT, PANEL, insets);
    const roomHeight = VIEWPORT.height - insets.top - insets.bottom;
    expect(view.scale).toBeCloseTo(roomHeight / PANEL.height);
    const left = view.x;
    const right = VIEWPORT.width - (view.x + PANEL.width * view.scale);
    expect(left - insets.left).toBeCloseTo(right - insets.right);
    expect(view.y).toBeCloseTo(insets.top);
  });

  it('keeps the panel clear of an overlay inset', () => {
    const insets = viewInsets(VIEWPORT, { ...NO_INSETS, bottom: 200 });
    const view = fitView(VIEWPORT, PANEL, insets);
    expect(view.y + PANEL.height * view.scale).toBeLessThanOrEqual(VIEWPORT.height - 200 + 1e-9);
  });
});

describe('zoom', () => {
  it('clamps the scale relative to the fitted scale', () => {
    expect(clampScale(100, 0.2)).toBeCloseTo(0.2 * MAX_ZOOM);
    expect(clampScale(0.001, 0.2)).toBeCloseTo(0.2 * MIN_ZOOM);
    expect(clampScale(0.3, 0.2)).toBe(0.3);
  });

  it('keeps the design point under the pointer in place', () => {
    const view = { scale: 0.25, x: 40, y: 30 };
    const focus: [number, number] = [420, 310];
    const before = screenToDesign(view, focus);
    const after = screenToDesign(zoomAround(view, focus, 0.75), focus);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it('turns wheel deltas into bounded zoom factors', () => {
    expect(wheelZoomFactor({ deltaY: -100, deltaMode: 0, ctrlKey: false })).toBeGreaterThan(1);
    expect(wheelZoomFactor({ deltaY: 100, deltaMode: 0, ctrlKey: false })).toBeLessThan(1);
    expect(wheelZoomFactor({ deltaY: -100000, deltaMode: 0, ctrlKey: true })).toBeCloseTo(Math.exp(0.5));
    expect(wheelZoomFactor({ deltaY: -3, deltaMode: 1, ctrlKey: false })).toBeCloseTo(
      wheelZoomFactor({ deltaY: -99, deltaMode: 0, ctrlKey: false }),
    );
  });
});

describe('clampPan', () => {
  it('keeps a strip of the panel on screen', () => {
    const view = clampPan({ scale: 0.5, x: 5000, y: -5000 }, VIEWPORT, PANEL);
    expect(view.x).toBe(VIEWPORT.width - 48);
    expect(view.y + PANEL.height * 0.5).toBe(48);
  });

  it('leaves a view that shows the panel unchanged', () => {
    const view = { scale: 0.2, x: 100, y: 50 };
    expect(clampPan(view, VIEWPORT, PANEL)).toEqual(view);
  });
});
