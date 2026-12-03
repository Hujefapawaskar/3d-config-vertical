import type { jsPDF } from 'jspdf';
import { horizontalRule } from '@/features/production-pdf/pdf/graphics';
import { drawRuns, drawText } from '@/features/production-pdf/pdf/text';
import { MARGIN, TEXT } from '@/features/production-pdf/pdf/theme';

export interface PageChrome {
  /** Header, left: the product title… */
  title: string;
  /** …followed by this reference in monospace (the configuration id). */
  reference: string;
  /** Header, right. */
  documentLabel: string;
  /** Footer, left (e.g. the generation date). */
  footerNote: string;
}

const HEADER_TOP = 30;
const FOOTER_TOP_FROM_BOTTOM = 36;
const RULE_GAP = 8;

/**
 * Header and footer on every page. Stamped after all pages exist, because the footer
 * needs the total page count ("Page 2 of 7").
 */
export function stampPageChrome(doc: jsPDF, chrome: PageChrome): void {
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    const left = MARGIN.x;
    const right = doc.internal.pageSize.getWidth() - MARGIN.x;
    const footerTop = doc.internal.pageSize.getHeight() - FOOTER_TOP_FROM_BOTTOM;

    drawRuns(
      doc,
      [
        { text: `${chrome.title}  ·  `, style: TEXT.small },
        { text: chrome.reference, style: TEXT.reference },
      ],
      left,
      HEADER_TOP,
    );
    drawText(doc, chrome.documentLabel, right, HEADER_TOP, TEXT.small, { align: 'right' });
    horizontalRule(doc, left, right, HEADER_TOP + TEXT.small.size + RULE_GAP);

    horizontalRule(doc, left, right, footerTop - RULE_GAP);
    drawText(doc, chrome.footerNote, left, footerTop, TEXT.small);
    drawText(doc, `Page ${page} of ${total}`, right, footerTop, TEXT.small, { align: 'right' });
  }
}
