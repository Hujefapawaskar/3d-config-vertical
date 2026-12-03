import { describe, expect, it } from 'vitest';
import { describeElement } from '@/features/design-panel/elements/describeElement';
import { imageLayer, textLayer } from '@/test/fixtures';

describe('describeElement', () => {
  it('describes a text by its font and printed height', () => {
    const text = textLayer({ fontFamily: 'Oswald', fontSize: 254 });

    expect(describeElement(text, 'in')).toBe('Oswald · 10.0" high');
    expect(describeElement(text, 'cm')).toBe('Oswald · 25.4 cm high');
  });

  it('describes an image by its printed size', () => {
    expect(describeElement(imageLayer({ width: 508, height: 254 }), 'in')).toBe('20.0" × 10.0"');
  });

  it('says when an element is locked', () => {
    expect(describeElement(imageLayer({ width: 508, height: 254, locked: true }), 'cm')).toBe(
      '50.8 cm × 25.4 cm · Locked',
    );
  });
});
