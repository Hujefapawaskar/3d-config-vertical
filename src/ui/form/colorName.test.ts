import { describe, expect, it } from 'vitest';
import { colorName } from '@/ui/form/colorName';

describe('colorName', () => {
  it('names the colours customers pick from', () => {
    expect(colorName('#14213d')).toBe('Dark blue');
    expect(colorName('#1d4ed8')).toBe('Blue');
    expect(colorName('#0ea5e9')).toBe('Sky blue');
    expect(colorName('#047857')).toBe('Dark green');
    expect(colorName('#65a30d')).toBe('Green');
    expect(colorName('#facc15')).toBe('Yellow');
    expect(colorName('#fca311')).toBe('Amber');
    expect(colorName('#ea580c')).toBe('Orange');
    expect(colorName('#dc2626')).toBe('Red');
    expect(colorName('#be185d')).toBe('Pink');
    expect(colorName('#6d28d9')).toBe('Purple');
  });

  it('tells greys, black and white apart by lightness', () => {
    expect(colorName('#111111')).toBe('Black');
    expect(colorName('#4b5563')).toBe('Dark grey');
    expect(colorName('#808080')).toBe('Grey');
    expect(colorName('#d1d5db')).toBe('Light grey');
    expect(colorName('#ffffff')).toBe('White');
  });

  it('marks very light and very dark shades', () => {
    expect(colorName('#800000')).toBe('Dark red');
    expect(colorName('#f5f5dc')).toBe('Light yellow');
  });

  it('accepts short and upper-case hex codes', () => {
    expect(colorName('#F00')).toBe('Red');
    expect(colorName('0a7')).toBe('Green');
  });
});
