import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyDelta, toCents } from '@/lib/money';

describe('formatMoney', () => {
  it('formats integer cents as currency', () => {
    expect(formatMoney(129900)).toBe('$1,299.00');
    expect(formatMoney(5)).toBe('$0.05');
    expect(formatMoney(-500)).toBe('-$5.00');
    expect(formatMoney(1250, 'EUR')).toBe('€12.50');
  });

  it('drops zero cents only in compact mode', () => {
    expect(formatMoney(129900, 'USD', { compact: true })).toBe('$1,299');
    expect(formatMoney(1250, 'USD', { compact: true })).toBe('$12.50');
  });
});

describe('formatMoneyDelta', () => {
  it('signs price differences and calls zero "Included"', () => {
    expect(formatMoneyDelta(4000)).toBe('+$40');
    expect(formatMoneyDelta(1250)).toBe('+$12.50');
    expect(formatMoneyDelta(-1500)).toBe('−$15');
    expect(formatMoneyDelta(0)).toBe('Included');
  });

  it('uses a typographic minus, not a hyphen', () => {
    expect(formatMoneyDelta(-100).codePointAt(0)).toBe(0x2212);
  });
});

describe('toCents', () => {
  it('converts decimal amounts without floating-point drift', () => {
    expect(toCents('12.5')).toBe(1250);
    expect(toCents('19.99')).toBe(1999);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(1.15)).toBe(115);
    expect(toCents(-3.5)).toBe(-350);
  });
});
