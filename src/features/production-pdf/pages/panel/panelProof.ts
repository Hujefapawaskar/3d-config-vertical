import type { jsPDF } from 'jspdf';
import { layerCorners } from '@/core/geometry/layerGeometry';
import type { Point2 } from '@/core/model/product';
import { getLayerBox } from '@/core/rendering/drawLayer';
import { formatLengthBoth } from '@/features/production-pdf/content/format';
import {
  containRect,
  designToRect,
  drawDimension,
  drawNumberTag,
  strokeLine,
  strokePolygon,
  type Rect,
  type StrokeStyle,
} from '@/features/production-pdf/pdf/graphics';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { drawParagraph, drawText, lineHeight, textWidth } from '@/features/production-pdf/pdf/text';
import { COLORS, HAIRLINE, SPACE, TEXT } from '@/features/production-pdf/pdf/theme';
import type { PanelProof } from '@/features/production-pdf/render/panelImages';

/** Room above and left of the proof for the dimension lines. */
const DIMENSION_SPACE = 24;
const DIMENSION_OFFSET = 12;
/** Number tags stay this far inside the proof, clear of the dimension lines. */
const TAG_INSET = 6;
const LEGEND_SAMPLE = 16;

const PANEL_EDGE: StrokeStyle = { color: COLORS.ink, width: 0.75 };
const SAFE_AREA: StrokeStyle = { color: COLORS.success, width: 0.6, dash: [3, 2], halo: true };
const ELEMENT_BOX: StrokeStyle = { color: COLORS.accent, width: 0.6, dash: [2, 1.5], halo: true };

/**
 * The panel exactly as printed (the shared renderer's raster) with vector annotations on
 * top: panel edge, safe area, each element's box numbered like the element table, and the
 * overall dimensions. The raster is placed at a uniform scale, never stretched.
 */
export function drawPanelProof(flow: PageFlow, panel: PanelProof, maxHeight: number): void {
  const { doc } = flow;
  const { left, width } = flow.box;
  const slot: Rect = {
    x: left + DIMENSION_SPACE,
    y: flow.y + DIMENSION_SPACE,
    width: width - DIMENSION_SPACE,
    height: maxHeight - DIMENSION_SPACE,
  };
  const proof: Rect = { ...containRect(panel.size, slot), y: slot.y };
  const toPage = designToRect(panel.size, proof);

  doc.addImage(panel.image.dataUrl, 'JPEG', proof.x, proof.y, proof.width, proof.height, panel.image.alias);
  // The frame that element positions are measured from (its top-left corner is 0, 0).
  doc.setDrawColor(COLORS.lineStrong);
  doc.setLineWidth(HAIRLINE);
  doc.rect(proof.x, proof.y, proof.width, proof.height, 'S');
  strokePolygon(doc, panel.outline.map(toPage), PANEL_EDGE);
  strokePolygon(doc, panel.safeArea.map(toPage), SAFE_AREA);
  drawElementBoxes(doc, panel, proof, toPage);

  const top = proof.y - DIMENSION_OFFSET;
  const side = proof.x - DIMENSION_OFFSET;
  const right = proof.x + proof.width;
  const bottom = proof.y + proof.height;
  drawDimension(doc, [proof.x, top], [right, top], formatLengthBoth(panel.size.width));
  drawDimension(doc, [side, proof.y], [side, bottom], formatLengthBoth(panel.size.height));
  flow.y = bottom + SPACE.md;
}

function drawElementBoxes(
  doc: jsPDF,
  panel: PanelProof,
  proof: Rect,
  toPage: (point: Point2) => Point2,
): void {
  const boxes = panel.design.layers.map((layer) => layerCorners(layer, getLayerBox(layer)).map(toPage));
  boxes.forEach((corners) => strokePolygon(doc, corners, ELEMENT_BOX));
  // Tags after all boxes, so no dashed line crosses a number.
  boxes.forEach((corners, index) =>
    drawNumberTag(doc, clampInto(corners[0], proof, TAG_INSET), String(index + 1)),
  );
}

function clampInto([x, y]: Point2, rect: Rect, inset: number): Point2 {
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  return [
    clamp(x, rect.x + inset, rect.x + rect.width - inset),
    clamp(y, rect.y + inset, rect.y + rect.height - inset),
  ];
}

interface LegendItem {
  label: string;
  sample: (doc: jsPDF, x: number, middle: number) => void;
}

/** Explains the proof's annotations (wraps onto a second line on narrow pages). */
export function drawProofLegend(flow: PageFlow, safeAreaMm: number): void {
  const { doc } = flow;
  const { left, right, width } = flow.box;
  const step = lineHeight(TEXT.small) + 3;
  const items: LegendItem[] = [
    { label: 'Panel edge', sample: strokeSample(PANEL_EDGE) },
    {
      label: `Safe area: keep text and logos ${formatLengthBoth(safeAreaMm)} inside the edge`,
      sample: strokeSample(SAFE_AREA),
    },
    {
      label: 'Element box – the number is its row in the table below',
      sample: (target, x, middle) => drawNumberTag(target, [x + LEGEND_SAMPLE / 2, middle], '1'),
    },
  ];
  const note =
    'Shown from the outside, as printed. Element positions are centres, measured from the ' +
    'top-left corner of the grey frame.';
  flow.ensureSpace(2 * step + lineHeight(TEXT.small) + SPACE.lg);

  let x = left;
  for (const item of items) {
    const itemWidth = LEGEND_SAMPLE + 5 + textWidth(doc, item.label, TEXT.small);
    if (x > left && x + itemWidth > right) {
      x = left;
      flow.y += step;
    }
    item.sample(doc, x, flow.y + lineHeight(TEXT.small) / 2);
    drawText(doc, item.label, x + LEGEND_SAMPLE + 5, flow.y, TEXT.small);
    x += itemWidth + SPACE.lg;
  }
  flow.y += step;
  flow.y += drawParagraph(doc, note, left, flow.y, width, TEXT.small) + SPACE.lg;
}

function strokeSample(stroke: StrokeStyle): LegendItem['sample'] {
  return (doc, x, middle) => strokeLine(doc, [x, middle], [x + LEGEND_SAMPLE, middle], stroke);
}
