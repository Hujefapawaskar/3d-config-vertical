import type { Size2 } from '@/core/model/product';
import { formatLength, formatSize, mmToUnit } from '@/lib/units';

/**
 * Display formats of the production sheet. Production works in both unit systems, so
 * every length is printed in inches AND centimetres.
 */

/** 2423 → `95.4" (242.3 cm)` */
export function formatLengthBoth(mm: number): string {
  return `${formatLength(mm, 'in')} (${formatLength(mm, 'cm')})`;
}

/**
 * Centimetre values sharing one unit: "242.4 × 159.0 cm" rather than "242.4 cm × 159.0 cm",
 * so the metric line fits narrow table columns without wrapping.
 */
function formatCentimetres(values: readonly number[], separator: string): string {
  return `${values.map((mm) => mmToUnit(mm, 'cm').toFixed(1)).join(separator)} cm`;
}

/** Width × height as two lines: `95.4" × 62.6"` and `242.4 × 159.0 cm`. */
export function formatSizeLines(size: Size2): [inches: string, centimetres: string] {
  return [formatSize(size, 'in'), formatCentimetres([size.width, size.height], ' × ')];
}

/** A point (x, y) as two lines: `47.7", 31.3"` and `121.2, 79.5 cm`. */
export function formatPointLines(x: number, y: number): [inches: string, centimetres: string] {
  return [`${formatLength(x, 'in')}, ${formatLength(y, 'in')}`, formatCentimetres([x, y], ', ')];
}

/** Clockwise degrees normalized to (-180°, 180°], one decimal: 370 → "10°", 270 → "-90°". */
export function formatRotation(degrees: number): string {
  const turned = ((degrees % 360) + 360) % 360;
  const rounded = Math.round((turned > 180 ? turned - 360 : turned) * 10) / 10;
  return `${rounded === 0 ? 0 : rounded}°`;
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

const DATE_TIME = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

/** "Dec 2, 2026, 9:41 PM GMT+1" – with the time zone, since production may sit elsewhere. */
export function formatDateTime(date: Date): string {
  return DATE_TIME.format(date);
}

/** "1 panel" / "3 panels" */
export function pluralize(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** "2 texts · 1 image", or "No artwork" for a colour-only panel. */
export function formatElementCounts({ images, texts }: { images: number; texts: number }): string {
  const parts = [texts && pluralize(texts, 'text'), images && pluralize(images, 'image')].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'No artwork';
}
