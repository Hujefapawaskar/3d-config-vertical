import { describe, expect, it } from 'vitest';
import { closestWeight, fontWeightLabel } from '@/features/design-panel/properties/fontWeights';

describe('fontWeightLabel', () => {
  it('uses the standard names of the weight scale', () => {
    expect(fontWeightLabel(400)).toBe('Regular');
    expect(fontWeightLabel(800)).toBe('Extra bold');
  });

  it('falls back to the number for non-standard weights', () => {
    expect(fontWeightLabel(450)).toBe('450');
  });
});

describe('closestWeight', () => {
  it('keeps the weight when the new font has it', () => {
    expect(closestWeight([400, 700, 900], 700)).toBe(700);
  });

  it('picks the nearest available weight, preferring the lighter one on a tie', () => {
    expect(closestWeight([400, 700], 800)).toBe(700);
    expect(closestWeight([400, 700, 900], 800)).toBe(700);
    expect(closestWeight([300, 500], 400)).toBe(300);
  });

  it('returns the target when the font lists no weights', () => {
    expect(closestWeight([], 600)).toBe(600);
  });
});
