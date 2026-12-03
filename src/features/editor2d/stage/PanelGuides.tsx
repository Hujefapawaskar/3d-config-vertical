import type Konva from 'konva';
import { useCallback } from 'react';
import { Shape } from 'react-konva';
import type { Point2 } from '@/core/model/product';
import { formatLength, type LengthUnit } from '@/lib/units';
import type { PanelShape } from './artwork';
import {
  CHROME,
  crisp,
  paintDimension,
  paintInScreenSpace,
  strokeTwoTone,
  tracePath,
  type ScreenPainter,
} from './paint';

interface PanelGuidesProps {
  panel: PanelShape;
  /** Safe-area polygon in millimetres (empty when the inset collapses). */
  safeArea: Point2[];
  unit: LengthUnit;
  showGuides: boolean;
}

/** Distance between the panel's bounding box and its dimension lines. */
const DIMENSION_GAP_PX = 16;

/**
 * Editor-only chrome over the artwork: the panel's hairline border and, when guides are on,
 * the safe area, the vertical centre line and the printed dimensions. It lives only in this
 * canvas, so it is never part of the 3D texture, a thumbnail or the production PDF.
 */
export function PanelGuides({ panel, safeArea, unit, showGuides }: PanelGuidesProps) {
  const paint = useCallback(
    (context: Konva.Context) => {
      paintInScreenSpace(context, (painter) => {
        paintBorder(painter, panel.outline);
        if (!showGuides) return;
        paintSafeArea(painter, safeArea);
        paintCenterLine(painter, panel);
        paintDimensions(painter, panel, unit);
      });
    },
    [panel, safeArea, unit, showGuides],
  );

  return <Shape sceneFunc={paint} listening={false} perfectDrawEnabled={false} />;
}

function paintBorder(painter: ScreenPainter, outline: readonly Point2[]): void {
  const { ctx } = painter;
  ctx.beginPath();
  tracePath(painter, outline);
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = CHROME.border;
  ctx.stroke();
}

function paintSafeArea(painter: ScreenPainter, safeArea: readonly Point2[]): void {
  if (safeArea.length < 3) return;
  painter.ctx.beginPath();
  tracePath(painter, safeArea);
  strokeTwoTone(painter.ctx, 5);
}

/** The vertical centre line, clipped to the panel (a peak's apex sits on it). */
function paintCenterLine(painter: ScreenPainter, { size, outline }: PanelShape): void {
  const { ctx, toScreen } = painter;
  const [x, top] = toScreen([size.width / 2, 0]);
  const [, bottom] = toScreen([size.width / 2, size.height]);
  ctx.save();
  ctx.beginPath();
  tracePath(painter, outline);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(crisp(x), top);
  ctx.lineTo(crisp(x), bottom);
  strokeTwoTone(ctx, 3, 0.7);
  ctx.restore();
}

/** Printed width below the panel and height on its left, in the customer's unit. */
function paintDimensions(painter: ScreenPainter, { size }: PanelShape, unit: LengthUnit): void {
  const { ctx, toScreen } = painter;
  const [left, top] = toScreen([0, 0]);
  const [right, bottom] = toScreen([size.width, size.height]);
  const below = bottom + DIMENSION_GAP_PX;
  const beside = left - DIMENSION_GAP_PX;
  paintDimension(ctx, [left, below], [right, below], formatLength(size.width, unit));
  paintDimension(ctx, [beside, bottom], [beside, top], formatLength(size.height, unit));
}
