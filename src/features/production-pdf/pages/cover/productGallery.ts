import type { jsPDF } from 'jspdf';
import { containRect, drawCard, type Rect } from '@/features/production-pdf/pdf/graphics';
import { drawParagraph, drawText, lineHeight, textWidth } from '@/features/production-pdf/pdf/text';
import { COLORS, HAIRLINE, SPACE, TEXT } from '@/features/production-pdf/pdf/theme';
import type { CapturedView } from '@/features/viewer3d/viewerApi';

/** Slot shape of the shots (height / width) – the viewer captures 4:3. */
const SHOT_ASPECT = 3 / 4;
const THUMBNAIL_COUNT = 3;
const UNAVAILABLE_HEIGHT = 96;

const thumbnailWidth = (width: number): number =>
  (width - (THUMBNAIL_COUNT - 1) * SPACE.sm) / THUMBNAIL_COUNT;

/** Height of the gallery at `width`: the hero shot plus a row of thumbnails. */
function galleryHeight(viewCount: number, width: number): number {
  if (viewCount === 0) return UNAVAILABLE_HEIGHT;
  const heroHeight = width * SHOT_ASPECT;
  return viewCount === 1 ? heroHeight : heroHeight + SPACE.sm + thumbnailWidth(width) * SHOT_ASPECT;
}

/** The widest gallery, up to `maxWidth`, that is at most `maxHeight` tall. */
export function fitGalleryWidth(viewCount: number, maxWidth: number, maxHeight: number): number {
  if (viewCount === 0) return maxWidth;
  // The height grows linearly with the width, so two samples give its exact inverse.
  const offset = galleryHeight(viewCount, 0);
  const slope = galleryHeight(viewCount, 1) - offset;
  return Math.min(maxWidth, (maxHeight - offset) / slope);
}

/**
 * Product shots on the cover: the first view large, up to three more as thumbnails below
 * it. Returns the height used.
 */
export function drawProductGallery(
  doc: jsPDF,
  views: readonly CapturedView[],
  frame: { x: number; y: number; width: number },
): number {
  const [hero, ...others] = views;
  if (!hero) return drawViewsUnavailable(doc, frame);

  const heroHeight = frame.width * SHOT_ASPECT;
  drawShot(doc, hero, { x: frame.x, y: frame.y, width: frame.width, height: heroHeight });

  const thumbWidth = thumbnailWidth(frame.width);
  const thumbY = frame.y + heroHeight + SPACE.sm;
  others.slice(0, THUMBNAIL_COUNT).forEach((view, index) => {
    const x = frame.x + index * (thumbWidth + SPACE.sm);
    drawShot(doc, view, { x, y: thumbY, width: thumbWidth, height: thumbWidth * SHOT_ASPECT });
  });
  return galleryHeight(views.length, frame.width);
}

function drawShot(doc: jsPDF, view: CapturedView, slot: Rect): void {
  doc.setFillColor(COLORS.stage);
  doc.rect(slot.x, slot.y, slot.width, slot.height, 'F');
  const image = containRect(view, slot);
  doc.addImage(view.dataUrl, 'JPEG', image.x, image.y, image.width, image.height, `view-${view.id}`);
  doc.setDrawColor(COLORS.line);
  doc.setLineWidth(HAIRLINE);
  doc.rect(slot.x, slot.y, slot.width, slot.height, 'S');
  drawCaption(doc, view.label, slot);
}

/** White label chip in the bottom-left corner of a shot. */
function drawCaption(doc: jsPDF, label: string, slot: Rect): void {
  const style = TEXT.small;
  const padX = 4;
  const height = lineHeight(style) + 3;
  const width = textWidth(doc, label, style) + 2 * padX;
  const x = slot.x + SPACE.xs;
  const y = slot.y + slot.height - SPACE.xs - height;
  doc.setFillColor(COLORS.white);
  doc.roundedRect(x, y, width, height, 3, 3, 'F');
  drawText(doc, label, x + padX, y + 1.8, { ...style, color: COLORS.ink });
}

function drawViewsUnavailable(doc: jsPDF, frame: { x: number; y: number; width: number }): number {
  drawCard(doc, { ...frame, height: UNAVAILABLE_HEIGHT }, { dash: [3, 2] });
  const center = frame.x + frame.width / 2;
  const textWidthLimit = frame.width - 2 * SPACE.lg;
  let y = frame.y + 26;
  y += drawText(doc, 'Product views unavailable', center, y, TEXT.bodyStrong, { align: 'center' }) + 2;
  drawParagraph(
    doc,
    'The 3D preview was not open when this sheet was created. The panel proofs on the following pages show the full artwork.',
    center,
    y,
    textWidthLimit,
    TEXT.small,
    { align: 'center' },
  );
  return UNAVAILABLE_HEIGHT;
}
