import type { jsPDF } from 'jspdf';
import type { ProductDefinition } from '@/core/model/product';
import type { PanelSummary } from '@/features/production-pdf/content/panels';
import { formatElementCounts, formatSizeLines, pluralize } from '@/features/production-pdf/content/format';
import {
  containRect,
  designToRect,
  drawSwatch,
  strokePolygon,
  type Rect,
} from '@/features/production-pdf/pdf/graphics';
import { drawPageHeading, drawSectionHeading } from '@/features/production-pdf/pdf/headings';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import {
  drawTable,
  layoutTable,
  tableLeadHeight,
  textCell,
  type TableColumn,
} from '@/features/production-pdf/pdf/table';
import { drawText, lineHeight } from '@/features/production-pdf/pdf/text';
import { COLORS, HAIRLINE, SPACE, TEXT } from '@/features/production-pdf/pdf/theme';
import type { PanelProof } from '@/features/production-pdf/render/panelImages';

/** Panels at least this many times wider than tall (strips such as valances) go two per row. */
const STRIP_ASPECT = 2.5;
const MAX_COLUMNS = 4;
const MAX_THUMBNAIL_HEIGHT = 150;
const CAPTION_GAP = 6;
const CAPTION_HEIGHT = lineHeight(TEXT.bodyStrong) + 3 * lineHeight(TEXT.small) + 2;
const SWATCH_SIZE = 7;

/**
 * Where an overview cell was drawn. Panel pages come later, so their page numbers are
 * written into the cells (and the cells linked to them) once every page exists.
 */
export interface PanelAnchor {
  sectionId: string;
  page: number;
  cell: Rect;
  /** Right end of the caption's first line, where "Page N" goes. */
  reference: { x: number; y: number };
}

/** All panels at a glance (grouped like the product, e.g. peaks then valances). */
export function drawPrintLayoutPage(
  flow: PageFlow,
  product: ProductDefinition,
  panels: readonly PanelProof[],
): PanelAnchor[] {
  flow.addPage('portrait');
  drawPageHeading(flow, {
    eyebrow: 'Print layout',
    title: 'All panels at a glance',
    subtitle: 'Every panel as printed, seen from the outside. Sizes are the finished panel dimensions.',
  });

  const anchors: PanelAnchor[] = [];
  for (const group of product.sectionGroups) {
    const members = panels.filter((panel) => panel.section.groupId === group.id);
    if (members.length) anchors.push(...drawPanelGroup(flow, group.label, members));
  }
  drawSolidColourPanels(
    flow,
    panels.filter((panel) => !panel.stats.hasArtwork),
  );
  return anchors;
}

/** Writes "Page N" into each overview cell and links the cell to that page. */
export function resolvePanelAnchors(
  doc: jsPDF,
  anchors: readonly PanelAnchor[],
  panelPages: ReadonlyMap<string, number>,
): void {
  for (const anchor of anchors) {
    const target = panelPages.get(anchor.sectionId);
    if (target === undefined) continue;
    doc.setPage(anchor.page);
    drawText(doc, `Page ${target}`, anchor.reference.x, anchor.reference.y, TEXT.link, { align: 'right' });
    const { x, y, width, height } = anchor.cell;
    doc.link(x, y, width, height, { pageNumber: target });
  }
}

const aspectOf = (panel: PanelSummary): number => panel.size.width / panel.size.height;

function drawPanelGroup(flow: PageFlow, title: string, panels: readonly PanelProof[]): PanelAnchor[] {
  const { left, width } = flow.box;
  const columns =
    Math.max(...panels.map(aspectOf)) >= STRIP_ASPECT ? 2 : Math.min(MAX_COLUMNS, panels.length);
  const cellWidth = (width - (columns - 1) * SPACE.md) / columns;
  const thumbnailHeight = Math.min(
    MAX_THUMBNAIL_HEIGHT,
    Math.max(...panels.map((panel) => cellWidth / aspectOf(panel))),
  );
  const rowHeight = thumbnailHeight + CAPTION_GAP + CAPTION_HEIGHT;

  drawSectionHeading(flow, title, { note: pluralize(panels.length, 'panel'), keepWith: rowHeight });
  const anchors: PanelAnchor[] = [];
  for (let start = 0; start < panels.length; start += columns) {
    flow.ensureSpace(rowHeight);
    panels.slice(start, start + columns).forEach((panel, column) => {
      const cell = {
        x: left + column * (cellWidth + SPACE.md),
        y: flow.y,
        width: cellWidth,
        height: rowHeight,
      };
      drawPanelCell(flow.doc, panel, cell, thumbnailHeight);
      anchors.push({
        sectionId: panel.section.id,
        page: flow.pageNumber,
        cell,
        reference: { x: cell.x + cell.width, y: cell.y + thumbnailHeight + CAPTION_GAP + 1 },
      });
    });
    flow.y += rowHeight + SPACE.lg;
  }
  return anchors;
}

function drawPanelCell(doc: jsPDF, panel: PanelProof, cell: Rect, thumbnailHeight: number): void {
  const thumbnail = containRect(panel.size, { ...cell, height: thumbnailHeight });
  doc.addImage(
    panel.image.dataUrl,
    'JPEG',
    thumbnail.x,
    thumbnail.y,
    thumbnail.width,
    thumbnail.height,
    panel.image.alias,
  );
  strokePolygon(doc, panel.outline.map(designToRect(panel.size, thumbnail)), {
    color: COLORS.inkMuted,
    width: HAIRLINE,
  });

  const [inches, centimetres] = formatSizeLines(panel.size);
  let y = cell.y + thumbnailHeight + CAPTION_GAP;
  y += drawText(doc, panel.section.label, cell.x, y, TEXT.bodyStrong);
  y += drawText(doc, inches, cell.x, y, TEXT.small);
  y += drawText(doc, centimetres, cell.x, y, TEXT.small) + 2;
  drawSwatch(
    doc,
    cell.x,
    y + (lineHeight(TEXT.small) - SWATCH_SIZE) / 2,
    SWATCH_SIZE,
    panel.design.background,
  );
  const summary = `${panel.design.background.toUpperCase()} · ${formatElementCounts(panel.stats)}`;
  drawText(doc, summary, cell.x + SWATCH_SIZE + 4, y, TEXT.small);
}

/** One line per panel, so a full set of plain panels fits below the overview. */
const SOLID_COLUMNS: ReadonlyArray<TableColumn<PanelSummary>> = [
  { header: 'Panel', weight: 22, cell: ({ section }) => textCell(section.label, TEXT.cellStrong) },
  { header: 'Group', weight: 20, cell: ({ groupLabel }) => textCell(groupLabel, TEXT.cellMuted) },
  {
    header: 'Printed size',
    weight: 36,
    cell: ({ size }) => {
      const [inches, centimetres] = formatSizeLines(size);
      return textCell(`${inches}   (${centimetres})`);
    },
  },
  {
    header: 'Background',
    weight: 22,
    cell: ({ design }) => textCell(design.background.toUpperCase(), TEXT.cell, design.background),
  },
];

/** Panels without artwork get no page of their own – this table is their specification. */
function drawSolidColourPanels(flow: PageFlow, panels: readonly PanelSummary[]): void {
  if (!panels.length) return;
  const table = layoutTable(flow.doc, { columns: SOLID_COLUMNS, rows: panels }, flow.box.width);
  drawSectionHeading(flow, 'Solid-colour panels', {
    note: 'No artwork – printed in the background colour only',
    keepWith: tableLeadHeight(table),
  });
  drawTable(flow, table);
}
