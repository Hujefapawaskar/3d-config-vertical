import type { Configuration } from '@/core/model/configuration';
import { isPdfEncodable } from '@/features/production-pdf/pdf/text';

/**
 * The configuration as pretty-printed JSON for the appendix.
 *
 * Embedded image data (data: URLs, often hundreds of kB) becomes a short placeholder, and
 * characters the PDF fonts cannot show are written as JSON `\u` escapes – so the printed
 * text is still valid, lossless JSON for everything but the preview rasters.
 */
export function configurationJson(configuration: Configuration): string {
  const abbreviate = (_key: string, value: unknown) =>
    typeof value === 'string' && value.startsWith('data:') ? embeddedPlaceholder(value) : value;
  let result = '';
  for (const char of JSON.stringify(configuration, abbreviate, 2)) {
    result += char === '\n' || isPdfEncodable(char) ? char : unicodeEscape(char);
  }
  return result;
}

/** "<embedded preview image, 182 KB>" */
function embeddedPlaceholder(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  const payload = dataUrl.length - comma - 1;
  const bytes = dataUrl.slice(0, comma).endsWith(';base64') ? (payload * 3) / 4 : payload;
  return `<embedded preview image, ${Math.max(1, Math.round(bytes / 1024))} KB>`;
}

/** "😀" → "😀" (one escape per UTF-16 unit, as JSON requires). */
function unicodeEscape(char: string): string {
  const units = Array.from({ length: char.length }, (_, index) => char.charCodeAt(index));
  return units.map((unit) => `\\u${unit.toString(16).padStart(4, '0')}`).join('');
}
