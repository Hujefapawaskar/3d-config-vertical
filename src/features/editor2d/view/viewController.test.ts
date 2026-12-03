import { describe, expect, it } from 'vitest';
import { createViewController, zoomLevel } from './viewController';
import { fitView, NO_INSETS, viewInsets } from './viewTransform';

const VIEWPORT = { width: 800, height: 500 };
const PANEL = { width: 2400, height: 1600 };

describe('createViewController', () => {
  it('lays out the fitted view, overlay insets included', () => {
    const controller = createViewController();
    const overlay = { ...NO_INSETS, bottom: 120 };
    controller.layout(VIEWPORT, PANEL, overlay, true);
    const state = controller.store.getState();
    expect(state.fitted).toBe(true);
    expect(state.view).toEqual(fitView(VIEWPORT, PANEL, viewInsets(VIEWPORT, overlay)));
    expect(zoomLevel(state)).toBe(1);
  });

  it('keeps a user zoom across container resizes and refits for another panel', () => {
    const controller = createViewController();
    controller.layout(VIEWPORT, PANEL, NO_INSETS, true);
    controller.zoomAt(2, [400, 250]);
    expect(controller.store.getState().fitted).toBe(false);
    expect(zoomLevel(controller.store.getState())).toBeCloseTo(2);

    const wider = { width: 1000, height: 500 };
    controller.layout(wider, PANEL, NO_INSETS, false);
    const resized = controller.store.getState();
    expect(resized.fitted).toBe(false);
    expect(resized.view.scale).toBeCloseTo(2 * fitView(VIEWPORT, PANEL).scale);

    controller.layout(wider, { width: 3000, height: 500 }, NO_INSETS, true);
    expect(controller.store.getState().fitted).toBe(true);
    controller.dispose();
  });

  it('follows container resizes while fitted', () => {
    const controller = createViewController();
    controller.layout(VIEWPORT, PANEL, NO_INSETS, true);
    controller.layout({ width: 400, height: 300 }, PANEL, NO_INSETS, false);
    expect(controller.store.getState().view).toEqual(fitView({ width: 400, height: 300 }, PANEL));
  });

  it('clamps zoom to the limits and pans within bounds', () => {
    const controller = createViewController();
    controller.layout(VIEWPORT, PANEL, NO_INSETS, true);
    controller.zoomAt(1000, [400, 250]);
    expect(zoomLevel(controller.store.getState())).toBeCloseTo(8);
    controller.panBy(1e6, 0);
    expect(controller.store.getState().view.x).toBe(VIEWPORT.width - 48);
  });
});
