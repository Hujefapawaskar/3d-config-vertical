import type { Configuration } from '@/core/model/configuration';
import { formatElementCounts, formatSizeLines } from '@/features/production-pdf/content/format';
import type { PanelSummary } from '@/features/production-pdf/content/panels';
import { drawElementTable } from '@/features/production-pdf/pages/panel/elementTable';
import { drawPanelProof, drawProofLegend } from '@/features/production-pdf/pages/panel/panelProof';
import { drawPageHeading } from '@/features/production-pdf/pdf/headings';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { drawTableAt, layoutTable, textCell, type TableColumn } from '@/features/production-pdf/pdf/table';
import { SPACE, TEXT } from '@/features/production-pdf/pdf/theme';
import type { PanelProof } from '@/features/production-pdf/render/panelImages';

/** Panels this many times wider than tall (strips such as valances) get a landscape page. */
const LANDSCAPE_ASPECT = 2.5;
/** Share of the content height the proof may take; the element table needs the rest. */
const PROOF_HEIGHT_SHARE = 0.5;

export interface PanelPageContext {
  assets: Configuration['assets'];
  safeAreaMm: number;
  /** Position among the panels that carry artwork (0-based) and their count. */
  index: number;
  total: number;
}

const FACT_COLUMNS: ReadonlyArray<TableColumn<PanelSummary>> = [
  {
    header: 'Printed size',
    weight: 2,
    cell: ({ size }) => textCell(formatSizeLines(size).join('   ·   ')),
  },
  {
    header: 'Background',
    weight: 1,
    cell: ({ design }) => textCell(design.background.toUpperCase(), TEXT.cell, design.background),
  },
  { header: 'Artwork', weight: 1, cell: ({ stats }) => textCell(formatElementCounts(stats)) },
];

/**
 * One page per panel that carries artwork: key facts, the annotated proof and the
 * element specification. Returns the page number, for cross-references.
 */
export function drawPanelPage(flow: PageFlow, panel: PanelProof, context: PanelPageContext): number {
  flow.addPage(panel.size.width / panel.size.height >= LANDSCAPE_ASPECT ? 'landscape' : 'portrait');
  const page = flow.pageNumber;
  drawPageHeading(flow, {
    eyebrow: `${panel.groupLabel} · artwork panel ${context.index + 1} of ${context.total}`,
    title: panel.section.label,
  });

  const facts = layoutTable(flow.doc, { columns: FACT_COLUMNS, rows: [panel] }, flow.box.width);
  flow.y += drawTableAt(flow.doc, facts, flow.box.left, flow.y) + SPACE.lg;

  drawPanelProof(flow, panel, flow.box.height * PROOF_HEIGHT_SHARE);
  drawProofLegend(flow, context.safeAreaMm);
  drawElementTable(flow, panel, context.assets);
  return page;
}
