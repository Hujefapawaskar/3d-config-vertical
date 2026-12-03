import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Point2, Size2 } from '@/core/model/product';
import { gsap, prefersReducedMotion } from '@/features/editor2d/motion';
import {
  clampPan,
  clampScale,
  fitView,
  NO_INSETS,
  viewInsets,
  zoomAround,
  type ViewInsets,
  type ViewTransform,
} from './viewTransform';

/**
 * Zoom/pan state of one editor, kept outside React: the Konva stage follows it
 * imperatively every frame, React components only select what they display (zoom %).
 */
export interface ViewState {
  view: ViewTransform;
  /** Scale at which the whole panel fits; the zoom level is `view.scale / fitScale`. */
  fitScale: number;
  /** True while the panel is shown fitted: it then follows container resizes. */
  fitted: boolean;
  viewport: Size2;
  panel: Size2;
  /** Stage pixels kept free around the fitted panel. */
  insets: ViewInsets;
}

export type ViewStore = StoreApi<ViewState>;

export interface ViewController {
  store: ViewStore;
  /**
   * Lays the view out for a viewport and panel, keeping `overlay` (room covered by the parent's
   * overlays) free as well; `refit` forces the fitted view (another panel).
   */
  layout(viewport: Size2, panel: Size2, overlay: ViewInsets, refit: boolean): void;
  /** Animated return to the fitted view. */
  fit(): void;
  /** Animated zoom around the viewport centre (toolbar buttons). */
  zoomBy(factor: number): void;
  /** Immediate zoom around a stage point (wheel, pinch). */
  zoomAt(factor: number, focus: Point2): void;
  panBy(dx: number, dy: number): void;
  panTo(x: number, y: number): void;
  dispose(): void;
}

export const zoomLevel = (state: ViewState): number => state.view.scale / state.fitScale;

const UNIT: Size2 = { width: 1, height: 1 };
const TWEEN_SECONDS = 0.28;

export function createViewController(): ViewController {
  const store = createStore<ViewState>(() => ({
    view: { scale: 1, x: 0, y: 0 },
    fitScale: 1,
    fitted: true,
    viewport: UNIT,
    panel: UNIT,
    insets: NO_INSETS,
  }));

  let tween: gsap.core.Tween | null = null;
  /** Where a running animation ends, so quick repeated clicks build on it. */
  let tweenTarget: ViewTransform | null = null;

  const stop = () => {
    tween?.kill();
    tween = null;
    tweenTarget = null;
  };

  const show = (view: ViewTransform, fitted = false) => {
    const { viewport, panel } = store.getState();
    store.setState({ view: fitted ? view : clampPan(view, viewport, panel), fitted });
  };

  const animateTo = (target: ViewTransform, fitted: boolean) => {
    stop();
    if (prefersReducedMotion()) {
      show(target, fitted);
      return;
    }
    const current = { ...store.getState().view };
    tweenTarget = target;
    tween = gsap.to(current, {
      ...target,
      duration: TWEEN_SECONDS,
      ease: 'power2.out',
      onUpdate: () => store.setState({ view: { ...current }, fitted: false }),
      onComplete: () => {
        tween = null;
        tweenTarget = null;
        show(target, fitted);
      },
    });
  };

  const zoomed = (base: ViewTransform, factor: number, focus: Point2): ViewTransform =>
    zoomAround(base, focus, clampScale(base.scale * factor, store.getState().fitScale));

  return {
    store,

    layout(viewport, panel, overlay, refit) {
      const insets = viewInsets(viewport, overlay);
      const fitted = fitView(viewport, panel, insets);
      const state = store.getState();
      if (refit || state.fitted) {
        stop();
        store.setState({ viewport, panel, insets, fitScale: fitted.scale, view: fitted, fitted: true });
      } else {
        const view = clampPan(state.view, viewport, panel);
        store.setState({ viewport, panel, insets, fitScale: fitted.scale, view });
      }
    },

    fit() {
      const { viewport, panel, insets } = store.getState();
      animateTo(fitView(viewport, panel, insets), true);
    },

    zoomBy(factor) {
      const { viewport, view } = store.getState();
      animateTo(zoomed(tweenTarget ?? view, factor, [viewport.width / 2, viewport.height / 2]), false);
    },

    zoomAt(factor, focus) {
      stop();
      show(zoomed(store.getState().view, factor, focus));
    },

    panBy(dx, dy) {
      stop();
      const { view } = store.getState();
      show({ ...view, x: view.x + dx, y: view.y + dy });
    },

    panTo(x, y) {
      stop();
      show({ ...store.getState().view, x, y });
    },

    dispose: stop,
  };
}
