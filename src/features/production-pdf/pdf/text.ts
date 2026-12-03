import type { jsPDF } from 'jspdf';
import type { TextStyle } from '@/features/production-pdf/pdf/theme';

/**
 * Text primitives. Every string goes through `pdfText()`: the built-in PDF fonts only cover
 * WinAnsiEncoding, and a single character outside it (an emoji, the narrow no-break space
 * Intl puts before "PM") makes jsPDF re-encode the WHOLE string into unreadable glyphs.
 */

/** Characters WinAnsiEncoding adds to Latin-1 (curly quotes, dashes, bullet, euro…). */
const WIN_ANSI_EXTRAS = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

/** Close stand-ins for common characters the PDF fonts lack. */
const LOOKALIKES: Readonly<Record<string, string>> = {
  '‐': '-',
  '‑': '-',
  '−': '-',
  '′': "'",
  '″': '"',
  '→': '->',
};

export function isPdfEncodable(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRAS.has(char);
}

/** The text with every character the PDF fonts cannot show replaced (spaces normalized, others "?"). */
export function pdfText(text: string): string {
  let result = '';
  for (const char of text) {
    if (isPdfEncodable(char)) result += char;
    else if (/\s/u.test(char)) result += ' ';
    else result += LOOKALIKES[char] ?? '?';
  }
  return result;
}

export function applyTextStyle(doc: jsPDF, style: TextStyle): void {
  doc.setFont(style.font, style.fontStyle);
  doc.setFontSize(style.size);
  doc.setTextColor(style.color);
  doc.setCharSpace(style.tracking ?? 0);
}

export function lineHeight(style: TextStyle): number {
  return style.size * style.leading;
}

/** Rendered width of a single line (jsPDF's measurement ignores letter spacing, so it is added here). */
export function textWidth(doc: jsPDF, text: string, style: TextStyle): number {
  applyTextStyle(doc, style);
  const safe = pdfText(text);
  return doc.getTextWidth(safe) + (style.tracking ?? 0) * Math.max(0, safe.length - 1);
}

/** Splits text into lines no wider than `width`; explicit line breaks are kept. */
export function wrapText(doc: jsPDF, text: string, style: TextStyle, width: number): string[] {
  applyTextStyle(doc, style);
  return text.split('\n').flatMap((line) => doc.splitTextToSize(pdfText(line), width) as string[]);
}

export interface TextPlacement {
  align?: 'left' | 'center' | 'right';
  /** Turns the text into a link. */
  url?: string;
}

/**
 * Draws lines with their TOP at `y` (`x` is the left, centre or right edge depending on
 * `align`). Alignment is computed here because jsPDF's own ignores letter spacing.
 * Returns the height used.
 */
export function drawLines(
  doc: jsPDF,
  lines: readonly string[],
  x: number,
  y: number,
  style: TextStyle,
  { align = 'left', url }: TextPlacement = {},
): number {
  const step = lineHeight(style);
  lines.forEach((line, index) => {
    const top = y + index * step;
    const width = textWidth(doc, line, style);
    const left = align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
    doc.text(pdfText(line), left, top, { baseline: 'top' });
    if (url) doc.link(left, top, width, step, { url });
  });
  return lines.length * step;
}

/** Draws one line; returns its height. */
export function drawText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  style: TextStyle,
  placement?: TextPlacement,
): number {
  return drawLines(doc, [text], x, y, style, placement);
}

/** Wraps `text` to `width` and draws it; returns the height used. */
export function drawParagraph(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  style: TextStyle,
  placement?: TextPlacement,
): number {
  return drawLines(doc, wrapText(doc, text, style, width), x, y, style, placement);
}

export function measureParagraph(doc: jsPDF, text: string, width: number, style: TextStyle): number {
  return wrapText(doc, text, style, width).length * lineHeight(style);
}

/** Differently styled pieces of text on one line (e.g. a title followed by a monospaced id). */
export function drawRuns(
  doc: jsPDF,
  runs: ReadonlyArray<{ text: string; style: TextStyle }>,
  x: number,
  y: number,
): void {
  let cursor = x;
  for (const run of runs) {
    drawText(doc, run.text, cursor, y, run.style);
    cursor += textWidth(doc, run.text, run.style);
  }
}
