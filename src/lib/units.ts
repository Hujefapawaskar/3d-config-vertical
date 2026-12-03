/** Length helpers. Design space is stored in millimeters; the UI may show inches or centimeters. */
export type LengthUnit = 'in' | 'cm';

export const MM_PER_INCH = 25.4;
export const MM_PER_FOOT = 304.8;

export function mmToUnit(mm: number, unit: LengthUnit): number {
  return unit === 'in' ? mm / MM_PER_INCH : mm / 10;
}

export function unitToMm(value: number, unit: LengthUnit): number {
  return unit === 'in' ? value * MM_PER_INCH : value * 10;
}

/** 1524 → `60.0"` / `152.4 cm` */
export function formatLength(mm: number, unit: LengthUnit, digits = 1): string {
  const value = mmToUnit(mm, unit).toFixed(digits);
  return unit === 'in' ? `${value}"` : `${value} cm`;
}

/** Width × height pair, e.g. `60.0" × 12.0"`. */
export function formatSize(size: { width: number; height: number }, unit: LengthUnit, digits = 1): string {
  return `${formatLength(size.width, unit, digits)} × ${formatLength(size.height, unit, digits)}`;
}
