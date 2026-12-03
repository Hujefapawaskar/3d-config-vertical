import { describe, expect, it } from 'vitest';
import { effectiveDpi, printQuality } from '@/core/configuration/printQuality';
import { imageAsset } from '@/test/fixtures';

describe('effectiveDpi', () => {
  it('divides the original pixel width by the printed width in inches', () => {
    // 4000 px across 1016 mm (40 in).
    expect(effectiveDpi({ width: 1016 }, imageAsset({ originalWidth: 4000 }))).toBeCloseTo(100, 9);
  });

  it('halves when the printed size doubles', () => {
    const asset = imageAsset();
    expect(effectiveDpi({ width: 800 }, asset)).toBeCloseTo(effectiveDpi({ width: 400 }, asset) / 2, 9);
  });

  it('falls back to the preview width when the original size is unknown', () => {
    const asset = imageAsset({ width: 800, originalWidth: undefined });
    expect(effectiveDpi({ width: 203.2 }, asset)).toBeCloseTo(100, 9);
  });

  it('treats vector artwork as infinitely sharp', () => {
    const svg = imageAsset({ mimeType: 'image/svg+xml', width: 100, originalWidth: 100 });
    expect(effectiveDpi({ width: 5000 }, svg)).toBe(Infinity);
    expect(printQuality(effectiveDpi({ width: 5000 }, svg))).toBe('good');
  });
});

describe('printQuality', () => {
  it.each([
    [300, 'good'],
    [100, 'good'],
    [99.9, 'fair'],
    [50, 'fair'],
    [49.9, 'poor'],
    [0, 'poor'],
  ])('rates %d DPI as %s', (dpi, quality) => {
    expect(printQuality(dpi)).toBe(quality);
  });
});
