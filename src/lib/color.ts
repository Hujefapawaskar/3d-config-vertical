/** Minimal colour utilities for swatches, contrast and validation. */

const HEX_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHexColor(value: string): boolean {
  return HEX_PATTERN.test(value);
}

/** Normalizes "#ABC" / "abc" / "#aabbcc" to "#aabbcc"; returns null for invalid input. */
export function normalizeHex(value: string): string | null {
  const raw = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`;
  if (!isHexColor(raw)) return null;
  const hex = raw.slice(1).toLowerCase();
  return hex.length === 3 ? `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}` : `#${hex}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex) ?? '#000000';
  const n = Number.parseInt(normalized.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Black or white, whichever reads better on top of `background`. */
export function readableTextColor(background: string): '#111111' | '#ffffff' {
  return relativeLuminance(background) > 0.45 ? '#111111' : '#ffffff';
}
