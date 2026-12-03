import { describe, expect, it } from 'vitest';
import { hexToRgb, isHexColor, normalizeHex, readableTextColor, relativeLuminance } from '@/lib/color';

describe('normalizeHex', () => {
  it.each([
    ['#ABC', '#aabbcc'],
    ['abc', '#aabbcc'],
    ['#14213D', '#14213d'],
    ['  fca311 ', '#fca311'],
  ])('normalizes %j to %s', (input, expected) => {
    expect(normalizeHex(input)).toBe(expected);
  });

  it.each(['', '#', '#abcd', '#12345', 'red', '#ggg', '##abc'])('rejects %j', (input) => {
    expect(normalizeHex(input)).toBeNull();
  });
});

describe('isHexColor', () => {
  it('accepts 3- and 6-digit hex colours with a hash', () => {
    expect(isHexColor('#fff')).toBe(true);
    expect(isHexColor('#A1b2C3')).toBe(true);
    expect(isHexColor('fff')).toBe(false);
    expect(isHexColor('#ffff')).toBe(false);
  });
});

describe('hexToRgb', () => {
  it('splits a colour into channels, treating invalid input as black', () => {
    expect(hexToRgb('#fca311')).toEqual([252, 163, 17]);
    expect(hexToRgb('#abc')).toEqual([170, 187, 204]);
    expect(hexToRgb('nope')).toEqual([0, 0, 0]);
  });
});

describe('relativeLuminance / readableTextColor', () => {
  it('spans 0 (black) to 1 (white)', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 12);
    expect(relativeLuminance('#808080')).toBeCloseTo(0.2159, 4);
  });

  it('picks the text colour that reads best on a background', () => {
    expect(readableTextColor('#ffffff')).toBe('#111111');
    expect(readableTextColor('#fca311')).toBe('#111111');
    expect(readableTextColor('#14213d')).toBe('#ffffff');
    expect(readableTextColor('#dc2626')).toBe('#ffffff');
  });
});
