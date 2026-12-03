import type { jsPDF } from 'jspdf';
import type { Point2, Size2 } from '@/core/model/product';
import { applyTextStyle, drawText, pdfText, textWidth } from '@/features/production-pdf/pdf/text';
import { COLORS, HAIRLINE, RADIUS, TEXT } from '@/features/production-pdf/pdf/theme';

/** Vector drawing primitives. Everything is in page points (origin top-left, y down). */

export interface StrokeStyle {
  color: string;
  width: number;
  /** Dash and gap lengths; omitted for a solid line. */
  dash?: [number, number];
  /**
   * Draws a wider white line underneath first, so the stroke stays visible on any
   * artwork colour (annotations over dark backgrounds).
   */
  halo?: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The largest rect with the content's aspect ratio that fits `slot`, centred in it. */
export function containRect(content: Size2, slot: Rect): Rect {
  const scale = Math.min(slot.width / content.width, slot.height / content.height);
  const width = content.width * scale;
  const height = content.height * scale;
  return { x: slot.x + (slot.width - width) / 2, y: slot.y + (slot.height - height) / 2, width, height };
}

/**
 * Maps design-space points (millimetres from the panel's top-left) into `rect`, which
 * shows the whole design at a uniform scale (see containRect) – never stretched.
 */
export function designToRect(size: Size2, rect: Rect): (point: Point2) => Point2 {
  const scale = rect.width / size.width;
  return ([x, y]) => [rect.x + x * scale, rect.y + y * scale];
}

function withStroke(doc: jsPDF, stroke: StrokeStyle, draw: () => void): void {
  if (stroke.halo) {
    doc.setDrawColor(COLORS.white);
    doc.setLineWidth(stroke.width + 1.2);
    doc.setLineDashPattern([], 0);
    draw();
  }
  doc.setDrawColor(stroke.color);
  doc.setLineWidth(stroke.width);
  doc.setLineDashPattern(stroke.dash ?? [], 0);
  draw();
  doc.setLineDashPattern([], 0);
}

export function strokePolygon(doc: jsPDF, points: readonly Point2[], stroke: StrokeStyle): void {
  if (points.length < 2) return;
  withStroke(doc, stroke, () => {
    points.forEach(([x, y], index) => (index === 0 ? doc.moveTo(x, y) : doc.lineTo(x, y)));
    doc.close();
    doc.stroke();
  });
}

export function strokeLine(doc: jsPDF, from: Point2, to: Point2, stroke: StrokeStyle): void {
  withStroke(doc, stroke, () => doc.line(from[0], from[1], to[0], to[1]));
}

export function horizontalRule(
  doc: jsPDF,
  x1: number,
  x2: number,
  y: number,
  color: string = COLORS.line,
): void {
  strokeLine(doc, [x1, y], [x2, y], { color, width: HAIRLINE });
}

/** Colour chip as a vector square with a hairline border (so white stays visible). */
export function drawSwatch(doc: jsPDF, x: number, y: number, size: number, color: string): void {
  doc.setFillColor(color);
  doc.setDrawColor(COLORS.lineStrong);
  doc.setLineWidth(HAIRLINE);
  doc.roundedRect(x, y, size, size, 1.5, 1.5, 'FD');
}

export interface BoxStyle {
  fill?: string;
  border?: string;
  dash?: [number, number];
}

/** Rounded card: light fill with a hairline border. */
export function drawCard(
  doc: jsPDF,
  rect: Rect,
  { fill = COLORS.canvas, border = COLORS.line, dash }: BoxStyle = {},
): void {
  doc.setFillColor(fill);
  doc.setDrawColor(border);
  doc.setLineWidth(HAIRLINE);
  doc.setLineDashPattern(dash ?? [], 0);
  doc.roundedRect(rect.x, rect.y, rect.width, rect.height, RADIUS, RADIUS, 'FD');
  doc.setLineDashPattern([], 0);
}

/** Numbered marker that ties an annotation on a proof to its table row. */
export function drawNumberTag(doc: jsPDF, center: Point2, label: string): void {
  doc.setFillColor(COLORS.accent);
  doc.setDrawColor(COLORS.white);
  doc.setLineWidth(1);
  doc.circle(center[0], center[1], 5.5, 'FD');
  applyTextStyle(doc, TEXT.smallStrong);
  doc.setTextColor(COLORS.white);
  doc.text(pdfText(label), center[0], center[1], { baseline: 'middle', align: 'center' });
}

const DIMENSION_TICK = 4;
const DIMENSION_STROKE: StrokeStyle = { color: COLORS.inkMuted, width: HAIRLINE };

/**
 * Technical-drawing dimension: a line with end ticks between `from` and `to` (horizontal
 * or vertical) and its label centred on it. Vertical labels read bottom to top.
 */
export function drawDimension(doc: jsPDF, from: Point2, to: Point2, label: string): void {
  const vertical = Math.abs(to[0] - from[0]) < Math.abs(to[1] - from[1]);
  strokeLine(doc, from, to, DIMENSION_STROKE);
  for (const [x, y] of [from, to]) {
    const tickFrom: Point2 = vertical ? [x - DIMENSION_TICK, y] : [x, y - DIMENSION_TICK];
    const tickTo: Point2 = vertical ? [x + DIMENSION_TICK, y] : [x, y + DIMENSION_TICK];
    strokeLine(doc, tickFrom, tickTo, DIMENSION_STROKE);
  }

  const style = TEXT.small;
  const width = textWidth(doc, label, style);
  const [cx, cy] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const pad = 3;
  doc.setFillColor(COLORS.white);
  if (vertical) {
    doc.rect(cx - style.size / 2 - 1, cy - width / 2 - pad, style.size + 2, width + 2 * pad, 'F');
    applyTextStyle(doc, style);
    doc.text(pdfText(label), cx, cy + width / 2, { angle: 90, baseline: 'middle' });
  } else {
    doc.rect(cx - width / 2 - pad, cy - style.size / 2 - 1, width + 2 * pad, style.size + 2, 'F');
    drawText(doc, label, cx, cy - style.size / 2, style, { align: 'center' });
  }
}
