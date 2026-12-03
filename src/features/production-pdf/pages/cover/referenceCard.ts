import { formatDateTime } from '@/features/production-pdf/content/format';
import { drawCard } from '@/features/production-pdf/pdf/graphics';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import {
  drawTableAt,
  layoutTable,
  type TableCell,
  type TableColumn,
} from '@/features/production-pdf/pdf/table';
import { SPACE, TEXT } from '@/features/production-pdf/pdf/theme';
import type { Quote } from '@/services/api/contracts';

/** The identifiers that tie the sheet to the order: configuration, quote, date and design link. */
export interface References {
  configurationId: string;
  quote: Quote | null;
  generatedAt: Date;
  shareUrl?: string;
}

function field(label: string, ...values: TableCell['paragraphs']): TableCell {
  return { paragraphs: [{ text: label.toUpperCase(), style: TEXT.label }, ...values] };
}

const ID_COLUMNS: ReadonlyArray<TableColumn<References>> = [
  {
    header: 'Configuration',
    weight: 40,
    cell: ({ configurationId }) =>
      field('Configuration ID', { text: configurationId, style: TEXT.monoDisplay }),
  },
  {
    header: 'Quote',
    weight: 30,
    cell: ({ quote }) =>
      quote
        ? field(
            'Quote',
            { text: quote.quoteId, style: TEXT.mono },
            { text: `Valid until ${formatDateTime(new Date(quote.expiresAt))}`, style: TEXT.cellMuted },
          )
        : field('Quote', { text: 'Price on request', style: TEXT.cell }),
  },
  {
    header: 'Generated',
    weight: 30,
    cell: ({ generatedAt }) => field('Generated', { text: formatDateTime(generatedAt), style: TEXT.cell }),
  },
];

const LINK_COLUMNS: ReadonlyArray<TableColumn<References>> = [
  {
    header: 'Design link',
    weight: 1,
    cell: ({ shareUrl }) =>
      shareUrl
        ? field('Design link', { text: shareUrl, style: TEXT.link, url: shareUrl })
        : field('Design link', {
            text: 'Not saved yet – saving the design or adding it to the cart creates a link.',
            style: TEXT.cellMuted,
          }),
  },
];

export function drawReferenceCard(flow: PageFlow, references: References): void {
  const { doc } = flow;
  const { left, width } = flow.box;
  const innerWidth = width - 2 * SPACE.md;
  const ids = layoutTable(doc, { columns: ID_COLUMNS, rows: [references], showHeader: false }, innerWidth);
  const link = layoutTable(
    doc,
    { columns: LINK_COLUMNS, rows: [references], showHeader: false, dividers: false },
    innerWidth,
  );
  const height = ids.height + link.height + 2 * SPACE.xs;

  flow.ensureSpace(height);
  drawCard(doc, { x: left, y: flow.y, width, height });
  const top = flow.y + SPACE.xs;
  drawTableAt(doc, link, left + SPACE.md, top + drawTableAt(doc, ids, left + SPACE.md, top));
  flow.y += height + SPACE.lg;
}
