import type { jsPDF } from 'jspdf';
import { MARGIN, PAGE_FORMAT } from '@/features/production-pdf/pdf/theme';

export type Orientation = 'portrait' | 'landscape';

/** Content area of the current page, in points (inside the margins). */
export interface ContentBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * Top-to-bottom layout over the document's pages. Page builders draw at the cursor `y`
 * and call `ensureSpace()` before every block that must not be split, so content never
 * runs into the footer and continues on a fresh page of the same orientation.
 */
export class PageFlow {
  readonly doc: jsPDF;
  /** Cursor: top of the next block, in points from the top of the page. */
  y: number = MARGIN.top;
  private pageCount = 0;

  /** `doc` is a fresh jsPDF document; its initial blank page is reused by the first `addPage()`. */
  constructor(doc: jsPDF) {
    this.doc = doc;
  }

  get box(): ContentBox {
    const width = this.doc.internal.pageSize.getWidth();
    const height = this.doc.internal.pageSize.getHeight();
    return {
      left: MARGIN.x,
      top: MARGIN.top,
      right: width - MARGIN.x,
      bottom: height - MARGIN.bottom,
      width: width - 2 * MARGIN.x,
      height: height - MARGIN.top - MARGIN.bottom,
    };
  }

  /** Points left between the cursor and the bottom margin. */
  get remaining(): number {
    return this.box.bottom - this.y;
  }

  /** 1-based number of the page being drawn. */
  get pageNumber(): number {
    return this.doc.getNumberOfPages();
  }

  get orientation(): Orientation {
    const { pageSize } = this.doc.internal;
    return pageSize.getWidth() > pageSize.getHeight() ? 'landscape' : 'portrait';
  }

  addPage(orientation: Orientation = this.orientation): void {
    const replaceInitialPage = this.pageCount === 0;
    if (!replaceInitialPage || orientation !== this.orientation) {
      this.doc.addPage(PAGE_FORMAT, orientation);
      if (replaceInitialPage) {
        this.doc.deletePage(1);
        this.doc.setPage(1);
      }
    }
    this.pageCount += 1;
    this.y = MARGIN.top;
  }

  /** Continues on a new page (same orientation) unless `height` fits below the cursor. */
  ensureSpace(height: number): boolean {
    if (this.y + height <= this.box.bottom) return false;
    this.addPage();
    return true;
  }
}
