import type { jsPDF } from 'jspdf';
import { describeDesign, describeSelections } from '@/core/configuration/summary';
import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import { layoutPriceSummary } from '@/features/production-pdf/pages/cover/priceSummary';
import { drawProductGallery, fitGalleryWidth } from '@/features/production-pdf/pages/cover/productGallery';
import { drawReferenceCard } from '@/features/production-pdf/pages/cover/referenceCard';
import {
  drawPageHeading,
  drawSectionHeading,
  SECTION_HEADING_HEIGHT,
  type Region,
} from '@/features/production-pdf/pdf/headings';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import {
  drawTableAt,
  layoutTable,
  textCell,
  type TableColumn,
  type TableLayout,
} from '@/features/production-pdf/pdf/table';
import { SPACE, TEXT } from '@/features/production-pdf/pdf/theme';
import type { CapturedView } from '@/features/viewer3d/viewerApi';
import type { Quote } from '@/services/api/contracts';

export interface CoverContent {
  product: ProductDefinition;
  configuration: Configuration;
  quote: Quote | null;
  views: readonly CapturedView[];
  shareUrl?: string;
  generatedAt: Date;
}

/** Widest share of the content width the product shots take; the order details sit beside them. */
const GALLERY_SHARE = 0.58;
/** The shots shrink to keep the price summary on page 1, but never below this width. */
const MIN_GALLERY_WIDTH = 220;

interface DetailRow {
  label: string;
  value: string;
}

const DETAIL_COLUMNS: ReadonlyArray<TableColumn<DetailRow>> = [
  { header: 'Option', weight: 40, cell: ({ label }) => textCell(label, TEXT.cellMuted) },
  { header: 'Selection', weight: 60, cell: ({ value }) => textCell(value) },
];

/**
 * Page 1 – everything needed to identify and quote the order at a glance: references,
 * product shots beside the selected options, and the price across the full width below.
 */
export function drawCoverPage(flow: PageFlow, content: CoverContent): void {
  const { doc } = flow;
  const { product, configuration } = content;
  flow.addPage('portrait');
  drawPageHeading(flow, {
    eyebrow: 'Production sheet',
    title: product.title,
    subtitle: product.subtitle,
    prominent: true,
  });
  drawReferenceCard(flow, {
    configurationId: configuration.id,
    quote: content.quote,
    generatedAt: content.generatedAt,
    shareUrl: content.shareUrl,
  });

  const { left, width } = flow.box;
  const rows = orderDetailRows(content);
  const price = layoutPriceSummary(doc, content.quote, width);
  const galleryWidth = fitGallery(flow, content.views.length, rows, price.height);
  const details: Region = { x: left + galleryWidth + SPACE.lg, width: width - galleryWidth - SPACE.lg };

  const top = flow.y;
  const galleryBottom =
    top + drawProductGallery(doc, content.views, { x: left, y: top, width: galleryWidth });
  const table = layoutOrderDetails(doc, rows, details.width);
  drawSectionHeading(flow, 'Order details', { region: details, keepWith: table.height });
  flow.y += drawTableAt(doc, table, details.x, flow.y);
  flow.y = Math.max(flow.y, galleryBottom) + SPACE.xl;
  price.draw(flow);
}

function orderDetailRows({ product, configuration }: CoverContent): DetailRow[] {
  return [
    ...describeSelections(product, configuration),
    { label: 'Quantity', value: String(configuration.quantity) },
    { label: 'Design', value: describeDesign(product, configuration) },
  ];
}

function layoutOrderDetails(doc: jsPDF, rows: readonly DetailRow[], width: number): TableLayout {
  return layoutTable(doc, { columns: DETAIL_COLUMNS, rows, showHeader: false }, width);
}

/**
 * Width of the product shots: as wide as GALLERY_SHARE allows, unless smaller shots keep
 * the price summary on page 1. When the order details alone leave no room for it, the
 * price moves to page 2 anyway and the shots keep their full size.
 */
function fitGallery(
  flow: PageFlow,
  viewCount: number,
  rows: readonly DetailRow[],
  priceHeight: number,
): number {
  const maxWidth = flow.box.width * GALLERY_SHARE;
  const room = flow.remaining - SPACE.xl - priceHeight;
  const narrowestDetails = flow.box.width - maxWidth - SPACE.lg;
  const detailsHeight = SECTION_HEADING_HEIGHT + layoutOrderDetails(flow.doc, rows, narrowestDetails).height;
  if (detailsHeight > room) return maxWidth;
  return Math.max(MIN_GALLERY_WIDTH, fitGalleryWidth(viewCount, maxWidth, room));
}
