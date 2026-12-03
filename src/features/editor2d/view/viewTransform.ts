import type { Point2, Size2 } from '@/core/model/product';

/**
 * Placement of a panel's design space (millimetres) on the editor stage (CSS pixels):
 * screen = design × scale + (x, y). The scale is always uniform, so the panel and its
 * artwork are never distorted on screen.
 */
export interface ViewTransform {
  scale: number;
  x: number;
  y: number;
}

/** Stage pixels kept free around the fitted panel. */
export interface ViewInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Zoom limits, relative to the fitted scale. */
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 8;

/** The header/toolbar overlay sits on top, dimension labels below and on the left. */
const BASE_INSETS: ViewInsets = { top: 60, right: 28, bottom: 44, left: 48 };
/** What the overlay row and the dimension labels need however small the stage is. */
const MIN_INSETS: ViewInsets = { top: 56, right: 12, bottom: 30, left: 30 };

/** Panel pixels that always stay on screen while panning, so the panel cannot get lost. */
const MIN_VISIBLE_PX = 48;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const NO_INSETS: ViewInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Insets shrink on small stages (phones) so the panel keeps most of the room. `overlay` is
 * room taken by the parent's own overlays (a picture-in-picture preview…), added as is.
 */
export function viewInsets(viewport: Size2, overlay: ViewInsets = NO_INSETS): ViewInsets {
  const k = clamp(Math.min(viewport.width, viewport.height) / 400, 0.6, 1);
  const side = (edge: keyof ViewInsets) => Math.max(BASE_INSETS[edge] * k, MIN_INSETS[edge]) + overlay[edge];
  return { top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left') };
}

/** The view that shows the whole panel, centred in the space left by the insets. */
export function fitView(
  viewport: Size2,
  panel: Size2,
  insets: ViewInsets = viewInsets(viewport),
): ViewTransform {
  const width = Math.max(1, viewport.width - insets.left - insets.right);
  const height = Math.max(1, viewport.height - insets.top - insets.bottom);
  const scale = Math.min(width / panel.width, height / panel.height);
  return {
    scale,
    x: insets.left + (width - panel.width * scale) / 2,
    y: insets.top + (height - panel.height * scale) / 2,
  };
}

export function clampScale(scale: number, fitScale: number): number {
  return clamp(scale, fitScale * MIN_ZOOM, fitScale * MAX_ZOOM);
}

/** Rescales the view while the design point under `focus` (stage px) stays where it is. */
export function zoomAround(view: ViewTransform, focus: Point2, scale: number): ViewTransform {
  const ratio = scale / view.scale;
  return {
    scale,
    x: focus[0] - (focus[0] - view.x) * ratio,
    y: focus[1] - (focus[1] - view.y) * ratio,
  };
}

/** Keeps at least a strip of the panel inside the viewport. */
export function clampPan(view: ViewTransform, viewport: Size2, panel: Size2): ViewTransform {
  const width = panel.width * view.scale;
  const height = panel.height * view.scale;
  const margin = Math.min(MIN_VISIBLE_PX, width, height);
  return {
    scale: view.scale,
    x: clamp(view.x, margin - width, viewport.width - margin),
    y: clamp(view.y, margin - height, viewport.height - margin),
  };
}

export function screenToDesign(view: ViewTransform, [x, y]: Point2): Point2 {
  return [(x - view.x) / view.scale, (y - view.y) / view.scale];
}

const PIXELS_PER_LINE = 33;
const PIXELS_PER_PAGE = 800;

/**
 * Zoom factor of one wheel event. Trackpad pinches arrive as ctrl+wheel with small deltas
 * and get a higher sensitivity; a mouse-wheel notch zooms by roughly 15%.
 */
export function wheelZoomFactor(event: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>): number {
  const unit = event.deltaMode === 1 ? PIXELS_PER_LINE : event.deltaMode === 2 ? PIXELS_PER_PAGE : 1;
  const sensitivity = event.ctrlKey ? 0.01 : 0.0015;
  return Math.exp(clamp(-event.deltaY * unit * sensitivity, -0.5, 0.5));
}
