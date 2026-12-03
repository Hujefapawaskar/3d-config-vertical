import type Konva from 'konva';
import type { Point2 } from '@/core/model/product';

/**
 * Canvas helpers for editor chrome (panel border, guides, dimension labels, snap lines).
 * Chrome keeps a constant on-screen size at every zoom level, so it is painted in
 * screen space; the artwork itself is painted in design space by the shared renderer.
 */

/** Editor chrome colours, mirroring the design tokens in src/index.css. */
export const CHROME = {
  border: 'rgba(15, 23, 42, 0.38)',
  shadow: 'rgba(15, 23, 42, 0.2)',
  shadowNear: 'rgba(15, 23, 42, 0.1)',
  guideDark: 'rgba(15, 23, 42, 0.5)',
  guideLight: 'rgba(255, 255, 255, 0.9)',
  dimension: '#64748b',
  dimensionText: '#475569',
  snap: '#d946ef',
} as const;

const LABEL_FONT = '600 11px Inter, ui-sans-serif, system-ui, sans-serif';

/** Maps design millimetres to stage (CSS) pixels. */
export type ToScreen = (point: Point2) => Point2;

export interface ScreenPainter {
  ctx: CanvasRenderingContext2D;
  toScreen: ToScreen;
  /** Device pixels per CSS pixel (shadows are not scaled by the canvas transform). */
  pixelRatio: number;
}

/** Runs `paint` with the context in CSS-pixel screen space. */
export function paintInScreenSpace(context: Konva.Context, paint: (painter: ScreenPainter) => void): void {
  const ctx = context._context;
  const pixelRatio = context.getCanvas().getPixelRatio();
  const { a, b, c, d, e, f } = ctx.getTransform();
  const toScreen: ToScreen = ([x, y]) => [(a * x + c * y + e) / pixelRatio, (b * x + d * y + f) / pixelRatio];
  ctx.save();
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  paint({ ctx, toScreen, pixelRatio });
  ctx.restore();
}

/** Adds a polyline (closed by default) through design points to the current path. */
export function tracePath(painter: ScreenPainter, points: readonly Point2[], closed = true): void {
  points.forEach((point, index) => {
    const [x, y] = painter.toScreen(point);
    if (index === 0) painter.ctx.moveTo(x, y);
    else painter.ctx.lineTo(x, y);
  });
  if (closed) painter.ctx.closePath();
}

/** Centre of a pixel row/column, so 1 px lines render crisp instead of blurred over two pixels. */
export const crisp = (value: number): number => Math.round(value - 0.5) + 0.5;

/** Strokes the current path as a two-tone dashed line that reads on light and dark panels alike. */
export function strokeTwoTone(ctx: CanvasRenderingContext2D, dash: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineWidth = 1;
  ctx.setLineDash([dash, dash]);
  ctx.strokeStyle = CHROME.guideDark;
  ctx.stroke();
  ctx.lineDashOffset = dash;
  ctx.strokeStyle = CHROME.guideLight;
  ctx.stroke();
  ctx.restore();
}

const TICK_PX = 4;
const LABEL_PADDING_PX = 6;

/**
 * A technical-drawing dimension: a line from `start` to `end` (screen px) with end ticks and
 * the measurement centred on it. Vertical dimensions run bottom → top so the text reads upwards.
 */
export function paintDimension(
  ctx: CanvasRenderingContext2D,
  start: Point2,
  end: Point2,
  label: string,
): void {
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  ctx.save();
  ctx.translate(crisp(start[0]), crisp(start[1]));
  ctx.rotate(Math.atan2(end[1] - start[1], end[0] - start[0]));
  ctx.font = LABEL_FONT;
  const gap = ctx.measureText(label).width + LABEL_PADDING_PX * 2;
  const lineEnd = (length - gap) / 2;

  ctx.beginPath();
  ctx.moveTo(0, -TICK_PX);
  ctx.lineTo(0, TICK_PX);
  ctx.moveTo(length, -TICK_PX);
  ctx.lineTo(length, TICK_PX);
  if (lineEnd > TICK_PX) {
    ctx.moveTo(0, 0);
    ctx.lineTo(lineEnd, 0);
    ctx.moveTo(length - lineEnd, 0);
    ctx.lineTo(length, 0);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = CHROME.dimension;
  ctx.stroke();

  ctx.fillStyle = CHROME.dimensionText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, length / 2, 0.5);
  ctx.restore();
}
