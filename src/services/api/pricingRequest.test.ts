import { describe, expect, it } from 'vitest';
import type { Configuration } from '@/core/model/configuration';
import { canopyTent } from '@/products/canopy-tent/product';
import { PricingRequestSchema } from '@/services/api/contracts';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';
import { blankConfiguration, imageLayer, textLayer, withLayers } from '@/test/fixtures';

const designed = withLayers(blankConfiguration(), {
  'roof-front': [imageLayer(), textLayer({ id: 'lyr_a' })],
  'valance-back': [textLayer({ id: 'lyr_b' })],
});

const withOptions = (configuration: Configuration, options: Configuration['options']): Configuration => ({
  ...configuration,
  options: { ...configuration.options, ...options },
});

const keyOf = (configuration: Configuration) =>
  pricingRequestKey(buildPricingRequest(canopyTent, configuration));

describe('buildPricingRequest', () => {
  it('sends what was chosen: options, quantity and element counts per panel', () => {
    const request = buildPricingRequest(canopyTent, {
      ...withOptions(designed, { addons: ['sandbags'] }),
      quantity: 3,
    });
    expect(request).toMatchObject({
      productId: 'canopy-tent',
      currency: 'USD',
      quantity: 3,
      options: {
        size: '8x8',
        frame: 'aluminum',
        frameColor: 'silver',
        production: 'standard',
        addons: ['sandbags'],
      },
    });
    expect(request.sections.map((section) => section.sectionId)).toEqual(
      canopyTent.sections.map((s) => s.id),
    );
    expect(request.sections[0]).toEqual({ sectionId: 'roof-front', groupId: 'roof', images: 1, texts: 1 });
    expect(request.sections.find((section) => section.sectionId === 'valance-back')).toEqual({
      sectionId: 'valance-back',
      groupId: 'valance',
      images: 0,
      texts: 1,
    });
    expect(PricingRequestSchema.parse(request)).toEqual(request);
  });

  it('omits inactive option groups (no frame finish without a frame)', () => {
    const request = buildPricingRequest(
      canopyTent,
      withOptions(designed, { frame: 'canopy-only', frameColor: 'black' }),
    );
    expect(request.options).not.toHaveProperty('frameColor');
    expect(request.options.frame).toBe('canopy-only');
  });

  it('never carries artwork payloads', () => {
    const serialized = keyOf(designed);
    expect(serialized).not.toContain('data:image');
    expect(serialized).not.toContain('lyr_');
  });
});

describe('pricingRequestKey', () => {
  it('stays the same when nothing billable changes', () => {
    const key = keyOf(designed);
    const moved = withLayers(designed, {
      'roof-front': [
        imageLayer({ x: 10, y: 20, width: 900, height: 450, rotation: 30 }),
        textLayer({ id: 'lyr_a', color: '#000000' }),
      ],
    });
    const recoloured = {
      ...designed,
      sections: {
        ...designed.sections,
        'roof-left': { ...designed.sections['roof-left'], background: '#dc2626' },
      },
    };
    expect(keyOf(structuredClone(designed))).toBe(key);
    expect(keyOf(moved)).toBe(key);
    expect(keyOf(recoloured)).toBe(key);
    expect(keyOf({ ...designed, id: 'cfg_other', updatedAt: '2030-01-01T00:00:00.000Z' })).toBe(key);
  });

  it('ignores the finish of a canopy-only tent', () => {
    const canopyOnly = withOptions(designed, { frame: 'canopy-only' });
    expect(keyOf(withOptions(canopyOnly, { frameColor: 'black' }))).toBe(
      keyOf(withOptions(canopyOnly, { frameColor: 'white' })),
    );
  });

  it('changes with anything that affects the price', () => {
    const key = keyOf(designed);
    expect(keyOf({ ...designed, quantity: 2 })).not.toBe(key);
    expect(keyOf(withOptions(designed, { production: 'rush' }))).not.toBe(key);
    expect(keyOf(withOptions(designed, { frameColor: 'black' }))).not.toBe(key);
    expect(keyOf(withLayers(designed, { 'valance-left': [textLayer()] }))).not.toBe(key);
  });
});
