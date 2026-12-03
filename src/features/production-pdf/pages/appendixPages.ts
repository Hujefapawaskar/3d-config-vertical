import type { Configuration } from '@/core/model/configuration';
import { configurationJson } from '@/features/production-pdf/content/configurationJson';
import { strokeLine } from '@/features/production-pdf/pdf/graphics';
import { drawPageHeading } from '@/features/production-pdf/pdf/headings';
import type { PageFlow } from '@/features/production-pdf/pdf/pageFlow';
import { drawText, lineHeight, textWidth } from '@/features/production-pdf/pdf/text';
import { COLORS, HAIRLINE, SPACE, TEXT } from '@/features/production-pdf/pdf/theme';

const COLUMN_GAP = SPACE.lg;
/** Line numbers up to 9999, plus a space. */
const GUTTER_CHARS = 5;

interface CodeLine {
  /** Source line number; null on the continuation of a wrapped line. */
  number: number | null;
  text: string;
}

/** Long lines are cut at `maxChars`; continuations are indented two more spaces. */
function wrapCodeLine(line: string, maxChars: number): string[] {
  if (line.length <= maxChars) return [line];
  const indent = ' '.repeat(Math.min(line.search(/\S|$/) + 2, Math.floor(maxChars / 2)));
  const room = maxChars - indent.length;
  const chunks = [line.slice(0, maxChars)];
  for (let start = maxChars; start < line.length; start += room) {
    chunks.push(indent + line.slice(start, start + room));
  }
  return chunks;
}

function codeLines(source: string, maxChars: number): CodeLine[] {
  return source
    .split('\n')
    .flatMap((line, index) =>
      wrapCodeLine(line, maxChars).map((text, part) => ({ number: part === 0 ? index + 1 : null, text })),
    );
}

/**
 * The configuration as stored, in two columns of small monospaced type: the machine-
 * readable record behind the sheet (and what support uses to restore the design).
 */
export function drawConfigurationAppendix(flow: PageFlow, configuration: Configuration): void {
  flow.addPage('portrait');
  drawPageHeading(flow, {
    eyebrow: 'Appendix',
    title: 'Configuration data',
    subtitle:
      `The design exactly as stored (JSON, schema version ${configuration.schemaVersion}). ` +
      'Embedded preview images are abbreviated; production prints from the original files.',
  });

  const { doc } = flow;
  const step = lineHeight(TEXT.code);
  const charWidth = textWidth(doc, '0', TEXT.code);
  const columnWidth = (flow.box.width - COLUMN_GAP) / 2;
  const gutter = GUTTER_CHARS * charWidth;
  const lines = codeLines(configurationJson(configuration), Math.floor((columnWidth - gutter) / charWidth));

  let column = 0;
  let columnTop = flow.y;
  for (const line of lines) {
    if (flow.y + step > flow.box.bottom) {
      if (column === 0) {
        const divider = flow.box.left + columnWidth + COLUMN_GAP / 2;
        strokeLine(doc, [divider, columnTop], [divider, flow.box.bottom], {
          color: COLORS.line,
          width: HAIRLINE,
        });
        column = 1;
      } else {
        flow.addPage();
        column = 0;
        columnTop = flow.y;
      }
      flow.y = columnTop;
    }
    const x = flow.box.left + column * (columnWidth + COLUMN_GAP);
    if (line.number !== null) {
      drawText(doc, String(line.number), x + gutter - charWidth, flow.y, TEXT.codeGutter, { align: 'right' });
    }
    drawText(doc, line.text, x + gutter, flow.y, TEXT.code);
    flow.y += step;
  }
}
