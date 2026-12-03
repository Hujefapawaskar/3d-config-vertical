import { describe, expect, it } from 'vitest';
import { MM_PER_FOOT, MM_PER_INCH, formatLength, formatSize, mmToUnit, unitToMm } from '@/lib/units';

describe('length conversion', () => {
  it('converts millimetres to inches and centimetres', () => {
    expect(mmToUnit(25.4, 'in')).toBe(1);
    expect(mmToUnit(1524, 'cm')).toBeCloseTo(152.4, 12);
    expect(unitToMm(60, 'in')).toBeCloseTo(1524, 12);
    expect(unitToMm(2.5, 'cm')).toBe(25);
  });

  it('round-trips through both units', () => {
    for (const mm of [0, 1, 123.456, 2438.4]) {
      expect(unitToMm(mmToUnit(mm, 'in'), 'in')).toBeCloseTo(mm, 9);
      expect(unitToMm(mmToUnit(mm, 'cm'), 'cm')).toBeCloseTo(mm, 9);
    }
  });

  it('defines a foot as twelve inches', () => {
    expect(MM_PER_FOOT).toBeCloseTo(12 * MM_PER_INCH, 12);
  });
});

describe('formatLength / formatSize', () => {
  it('formats lengths with their unit', () => {
    expect(formatLength(1524, 'in')).toBe('60.0"');
    expect(formatLength(1524, 'cm')).toBe('152.4 cm');
    expect(formatLength(1524, 'in', 0)).toBe('60"');
  });

  it('formats a width × height pair', () => {
    expect(formatSize({ width: 1524, height: 304.8 }, 'in')).toBe('60.0" × 12.0"');
    expect(formatSize({ width: 1524, height: 304.8 }, 'cm', 0)).toBe('152 cm × 30 cm');
  });
});
