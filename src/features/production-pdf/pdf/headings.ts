import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { drawParagraph, drawText, lineHeight } from '@/features/production-pdf/pdf/text';
import { SPACE, TEXT } from '@/features/production-pdf/pdf/theme';

/** Horizontal slice of the content box (a column), in points. */
export interface Region {
  x: number;
  width: number;
}

export interface PageHeading {
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Larger title for the cover. */
  prominent?: boolean;
}

/** Eyebrow, title and optional subtitle at the top of a page. */
export function drawPageHeading(flow: PageFlow, heading: PageHeading): void {
  const { doc } = flow;
  const { left, width } = flow.box;
  flow.y += drawText(doc, heading.eyebrow.toUpperCase(), left, flow.y, TEXT.eyebrow) + 3;
  flow.y += drawParagraph(
    doc,
    heading.title,
    left,
    flow.y,
    width,
    heading.prominent ? TEXT.display : TEXT.title,
  );
  if (heading.subtitle) flow.y += 3 + drawParagraph(doc, heading.subtitle, left, flow.y, width, TEXT.muted);
  flow.y += SPACE.lg;
}

/** Height a section heading takes above its content. */
export const SECTION_HEADING_HEIGHT = lineHeight(TEXT.heading) + SPACE.xs;

export interface SectionHeadingOptions {
  region?: Region;
  /** Small right-aligned text on the heading line (e.g. a currency or a count). */
  note?: string;
  /** Height of the content that must stay on the same page as the heading. */
  keepWith?: number;
}

/** Bold block heading; moves to a new page with its content rather than standing alone. */
export function drawSectionHeading(
  flow: PageFlow,
  title: string,
  { region, note, keepWith = 40 }: SectionHeadingOptions = {},
): void {
  flow.ensureSpace(SECTION_HEADING_HEIGHT + keepWith);
  const { x, width } = region ?? { x: flow.box.left, width: flow.box.width };
  drawText(flow.doc, title, x, flow.y, TEXT.heading);
  if (note) drawText(flow.doc, note, x + width, flow.y + 2, TEXT.small, { align: 'right' });
  flow.y += SECTION_HEADING_HEIGHT;
}
