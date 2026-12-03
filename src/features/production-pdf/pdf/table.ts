import type { jsPDF } from 'jspdf';
import { drawSwatch, horizontalRule } from '@/features/production-pdf/pdf/graphics';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { drawLines, lineHeight, wrapText } from '@/features/production-pdf/pdf/text';
import { COLORS, TEXT, type TextStyle } from '@/features/production-pdf/pdf/theme';

/**
 * Tables are laid out first (text wrapped, rows measured) and drawn afterwards, so callers
 * can decide where a table fits before drawing it. Rows are never split across pages.
 * The outer columns have no outside padding, so cell text lines up with headings.
 */

/** One paragraph of a cell; paragraphs stack vertically and wrap to the column width. */
export interface CellParagraph {
  text: string;
  style?: TextStyle;
  url?: string;
  /** Extra space above the paragraph, to separate groups of facts within a cell. */
  spaceBefore?: number;
}

export interface TableCell {
  paragraphs: CellParagraph[];
  /** Colour chip (hex) drawn before the text. */
  swatch?: string;
}

export interface TableColumn<Row> {
  header: string;
  /** Relative width: columns share the table width in proportion to their weights. */
  weight: number;
  align?: 'left' | 'right';
  cell(row: Row, index: number): TableCell;
}

export interface TableSpec<Row> {
  columns: ReadonlyArray<TableColumn<Row>>;
  rows: readonly Row[];
  /** Column titles above the rows (default true); key–value lists turn them off. */
  showHeader?: boolean;
  /** Hairline under every row (default true). */
  dividers?: boolean;
}

/** A measured row, drawable at any position. */
export interface RowLayout {
  height: number;
  draw(doc: jsPDF, x: number, y: number): void;
}

export interface TableLayout {
  header: RowLayout | null;
  rows: RowLayout[];
  /** Height when drawn in one piece. */
  height: number;
}

const PAD_X = 5;
const PAD_Y = 4.5;
const SWATCH_SIZE = 7.5;
const SWATCH_GAP = 4;

/** A cell with a single paragraph. */
export function textCell(text: string, style?: TextStyle, swatch?: string): TableCell {
  return { paragraphs: [{ text, style }], swatch };
}

interface CellBox {
  width: number;
  padLeft: number;
  padRight: number;
  align: 'left' | 'right';
}

function layoutCell(doc: jsPDF, cell: TableCell, box: CellBox): RowLayout {
  const indent = cell.swatch ? SWATCH_SIZE + SWATCH_GAP : 0;
  const textWidth = Math.max(1, box.width - box.padLeft - box.padRight - indent);
  const paragraphs = cell.paragraphs.map((paragraph) => {
    const style = paragraph.style ?? TEXT.cell;
    return {
      style,
      url: paragraph.url,
      spaceBefore: paragraph.spaceBefore ?? 0,
      lines: wrapText(doc, paragraph.text, style, textWidth),
    };
  });
  const contentHeight = paragraphs.reduce(
    (sum, p) => sum + p.spaceBefore + p.lines.length * lineHeight(p.style),
    0,
  );

  return {
    height: contentHeight + 2 * PAD_Y,
    draw(target, x, y) {
      let cursor = y + PAD_Y;
      if (cell.swatch && paragraphs.length) {
        const firstLine = lineHeight(paragraphs[0].style);
        drawSwatch(
          target,
          x + box.padLeft,
          cursor + (firstLine - SWATCH_SIZE) / 2 - 0.5,
          SWATCH_SIZE,
          cell.swatch,
        );
      }
      const textX = box.align === 'right' ? x + box.width - box.padRight : x + box.padLeft + indent;
      for (const { lines, style, url, spaceBefore } of paragraphs) {
        cursor += spaceBefore;
        cursor += drawLines(target, lines, textX, cursor, style, { align: box.align, url });
      }
    },
  };
}

function layoutRow(
  doc: jsPDF,
  cells: readonly TableCell[],
  boxes: readonly CellBox[],
  divider: string | null,
): RowLayout {
  const laidOut = cells.map((cell, index) => layoutCell(doc, cell, boxes[index]));
  const height = Math.max(...laidOut.map((cell) => cell.height));
  const width = boxes.reduce((sum, box) => sum + box.width, 0);
  return {
    height,
    draw(target, x, y) {
      let cellX = x;
      laidOut.forEach((cell, index) => {
        cell.draw(target, cellX, y);
        cellX += boxes[index].width;
      });
      if (divider) horizontalRule(target, x, x + width, y + height, divider);
    },
  };
}

export function layoutTable<Row>(doc: jsPDF, spec: TableSpec<Row>, width: number): TableLayout {
  const { columns } = spec;
  const totalWeight = columns.reduce((sum, column) => sum + column.weight, 0);
  const boxes = columns.map((column, index): CellBox => ({
    width: (column.weight / totalWeight) * width,
    padLeft: index === 0 ? 0 : PAD_X,
    padRight: index === columns.length - 1 ? 0 : PAD_X,
    align: column.align ?? 'left',
  }));

  const headerCells = columns.map((column) => textCell(column.header.toUpperCase(), TEXT.label));
  const header = spec.showHeader === false ? null : layoutRow(doc, headerCells, boxes, COLORS.lineStrong);
  const divider = spec.dividers === false ? null : COLORS.line;
  const rows = spec.rows.map((row, index) =>
    layoutRow(
      doc,
      columns.map((column) => column.cell(row, index)),
      boxes,
      divider,
    ),
  );
  const height = (header?.height ?? 0) + rows.reduce((sum, row) => sum + row.height, 0);
  return { header, rows, height };
}

/** Height of the header plus the first row: what must stay together on a page. */
export function tableLeadHeight(table: TableLayout): number {
  return (table.header?.height ?? 0) + (table.rows[0]?.height ?? 0);
}

/** Draws at the flow cursor, continuing on new pages as needed (the header repeats). */
export function drawTable(flow: PageFlow, table: TableLayout, x: number = flow.box.left): void {
  const drawHeader = (): void => {
    if (!table.header) return;
    table.header.draw(flow.doc, x, flow.y);
    flow.y += table.header.height;
  };
  flow.ensureSpace(tableLeadHeight(table));
  drawHeader();
  for (const row of table.rows) {
    if (flow.ensureSpace(row.height)) drawHeader();
    row.draw(flow.doc, x, flow.y);
    flow.y += row.height;
  }
}

/** Draws in one piece at (x, y) – the caller made sure it fits. Returns the height. */
export function drawTableAt(doc: jsPDF, table: TableLayout, x: number, y: number): number {
  let cursor = y;
  for (const row of table.header ? [table.header, ...table.rows] : table.rows) {
    row.draw(doc, x, cursor);
    cursor += row.height;
  }
  return cursor - y;
}
