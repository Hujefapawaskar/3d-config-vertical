import type { jsPDF } from 'jspdf';
import { formatDateTime, pluralize } from '@/features/production-pdf/content/format';
import { drawSectionHeading, SECTION_HEADING_HEIGHT } from '@/features/production-pdf/pdf/headings';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { drawTableAt, layoutTable, textCell, type TableColumn } from '@/features/production-pdf/pdf/table';
import { drawParagraph, drawText, lineHeight, measureParagraph } from '@/features/production-pdf/pdf/text';
import { SPACE, TEXT, type TextStyle } from '@/features/production-pdf/pdf/theme';
import { formatMoney } from '@/lib/money';
import type { Quote, QuoteLine } from '@/services/api/contracts';

/**
 * Price summary exactly as quoted by the pricing API: the quote's own lines, subtotal,
 * discounts and total. Nothing is recomputed here – the sheet mirrors the backend.
 */

/** The block measured before drawing, so the cover can make room for it on page 1. */
export interface PriceSummaryLayout {
  /** Height of the whole block: heading, table and note. */
  height: number;
  /** Draws at the cursor across the content width – on the next page if it does not fit. */
  draw(flow: PageFlow): void;
}

interface PriceRow {
  label: string;
  detail?: string;
  amount: number;
  emphasis?: 'subtotal' | 'total';
}

const EMPHASIS_STYLE = { subtotal: TEXT.cellStrong, total: TEXT.total } as const;

const rowStyle = ({ emphasis }: PriceRow): TextStyle => (emphasis ? EMPHASIS_STYLE[emphasis] : TEXT.cell);

function priceColumns(currency: string): ReadonlyArray<TableColumn<PriceRow>> {
  return [
    { header: 'Item', weight: 34, cell: (row) => textCell(row.label, rowStyle(row)) },
    { header: 'Details', weight: 46, cell: ({ detail }) => textCell(detail ?? '', TEXT.cellMuted) },
    {
      header: 'Amount',
      weight: 20,
      align: 'right',
      cell: (row) => textCell(formatMoney(row.amount, currency), rowStyle(row)),
    },
  ];
}

/** "2 peaks × $30.00 · $60.00 × 2" – the quote's own explanation plus the quantity. */
function lineDetail(line: QuoteLine, currency: string): string | undefined {
  const parts = [
    line.detail,
    line.quantity > 1 ? `${formatMoney(line.unitAmount, currency)} × ${line.quantity}` : null,
  ];
  return parts.filter(Boolean).join(' · ') || undefined;
}

function priceRows(quote: Quote): PriceRow[] {
  const toRow = (line: QuoteLine): PriceRow => ({
    label: line.label,
    detail: lineDetail(line, quote.currency),
    amount: line.amount,
  });
  return [
    ...quote.lines.filter((line) => line.kind !== 'discount').map(toRow),
    { label: 'Subtotal', amount: quote.subtotal, emphasis: 'subtotal' },
    ...quote.lines.filter((line) => line.kind === 'discount').map(toRow),
    {
      label: 'Total',
      detail: `For ${pluralize(quote.quantity, 'tent')}`,
      amount: quote.total,
      emphasis: 'total',
    },
  ];
}

export function layoutPriceSummary(doc: jsPDF, quote: Quote | null, width: number): PriceSummaryLayout {
  return quote ? layoutQuote(doc, quote, width) : layoutPriceOnRequest(doc, width);
}

function layoutQuote(doc: jsPDF, quote: Quote, width: number): PriceSummaryLayout {
  const table = layoutTable(doc, { columns: priceColumns(quote.currency), rows: priceRows(quote) }, width);
  const note =
    `Price per tent ${formatMoney(quote.unitPrice, quote.currency)} – tent, options and print, ` +
    `before discounts and accessories. Quote valid until ${formatDateTime(new Date(quote.expiresAt))}.`;
  const noteHeight = SPACE.sm + measureParagraph(doc, note, width, TEXT.small);
  return {
    height: SECTION_HEADING_HEIGHT + table.height + noteHeight,
    draw(flow) {
      drawSectionHeading(flow, 'Price summary', {
        note: quote.currency,
        keepWith: table.height + noteHeight,
      });
      const { left } = flow.box;
      flow.y += drawTableAt(flow.doc, table, left, flow.y);
      flow.y += SPACE.sm + drawParagraph(flow.doc, note, left, flow.y + SPACE.sm, width, TEXT.small);
    },
  };
}

function layoutPriceOnRequest(doc: jsPDF, width: number): PriceSummaryLayout {
  const note = 'No confirmed price was available when this sheet was created.';
  const bodyHeight =
    SPACE.xs + lineHeight(TEXT.total) + SPACE.xs + measureParagraph(doc, note, width, TEXT.small);
  return {
    height: SECTION_HEADING_HEIGHT + bodyHeight,
    draw(flow) {
      drawSectionHeading(flow, 'Price summary', { keepWith: bodyHeight });
      const { left } = flow.box;
      flow.y += SPACE.xs + drawText(flow.doc, 'Price on request', left, flow.y + SPACE.xs, TEXT.total);
      flow.y += SPACE.xs + drawParagraph(flow.doc, note, left, flow.y + SPACE.xs, width, TEXT.small);
    },
  };
}
