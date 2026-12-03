import { describe, expect, it } from 'vitest';
import { createConfiguration } from '@/core/configuration/createConfiguration';
import { parseConfiguration, parseModelZones } from '@/core/configuration/schema';
import zones5x5 from '@/products/canopy-tent/print-zones/tent-5x5.json';
import zones6x6 from '@/products/canopy-tent/print-zones/tent-6.5x6.5.json';
import zones8x8 from '@/products/canopy-tent/print-zones/tent-8x8.json';
import { canopyTent } from '@/products/canopy-tent/product';
import { blankConfiguration, imageLayer, textLayer, withLayers } from '@/test/fixtures';

/** What arrives from IndexedDB, the API or postMessage: plain JSON. */
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('parseConfiguration', () => {
  it('round-trips a configuration through JSON', () => {
    const configuration = withLayers(createConfiguration(canopyTent), {
      'roof-right': [imageLayer(), textLayer({ text: 'Line 1\nLine 2', align: 'left' })],
    });
    expect(parseConfiguration(asJson(configuration), canopyTent)).toEqual(configuration);
  });

  it('rejects a configuration of another product', () => {
    const other = { ...blankConfiguration(), productId: 'flag' };
    expect(() => parseConfiguration(asJson(other), canopyTent)).toThrow(
      /product "flag", expected "canopy-tent"/,
    );
  });

  it.each([
    ['not an object', null],
    ['a newer schema version', { ...blankConfiguration(), schemaVersion: 2 }],
    ['a quantity of zero', { ...blankConfiguration(), quantity: 0 }],
    [
      'a malformed colour',
      withLayers(blankConfiguration(), { 'roof-front': [textLayer({ color: 'white' })] }),
    ],
    [
      'an opacity above 1',
      withLayers(blankConfiguration(), { 'roof-front': [imageLayer({ opacity: 1.5 })] }),
    ],
    [
      'an image without a size',
      withLayers(blankConfiguration(), { 'roof-front': [imageLayer({ width: 0 })] }),
    ],
  ])('rejects %s', (_case, input) => {
    expect(() => parseConfiguration(asJson(input), canopyTent)).toThrow();
  });

  it('drops unknown sections and recreates missing ones with their group background', () => {
    const { sections, ...rest } = blankConfiguration();
    const { 'valance-back': _missing, ...kept } = sections;
    const input = { ...rest, sections: { ...kept, sidewall: { background: '#000000', layers: [] } } };

    const parsed = parseConfiguration(asJson(input), canopyTent);
    expect(Object.keys(parsed.sections)).toEqual(canopyTent.sections.map((section) => section.id));
    expect(parsed.sections['valance-back']).toEqual({ background: '#fca311', layers: [] });
  });

  it('removes image elements whose asset is missing and keeps everything else', () => {
    const configuration = withLayers(blankConfiguration(), {
      'roof-front': [imageLayer(), imageLayer({ id: 'lyr_orphan', assetId: 'ast_gone' }), textLayer()],
    });
    const layers = parseConfiguration(asJson(configuration), canopyTent).sections['roof-front'].layers;
    expect(layers.map((layer) => layer.id)).toEqual(['lyr_image', 'lyr_text']);
  });

  it('sanitizes the option selections', () => {
    const input = { ...blankConfiguration(), options: { size: '12x12', addons: 'sandbags', colour: 'red' } };
    expect(parseConfiguration(asJson(input), canopyTent).options).toEqual({
      size: '8x8',
      frame: 'aluminum',
      frameColor: 'silver',
      production: 'standard',
      addons: ['sandbags'],
    });
  });
});

describe('parseModelZones', () => {
  it.each([zones5x5, zones6x6, zones8x8])('accepts the generated zones of $source', (zones) => {
    expect(parseModelZones(zones).sections).toHaveLength(8);
  });

  it('rejects a stale or hand-edited file', () => {
    expect(() => parseModelZones({ ...zones8x8, units: 'cm' })).toThrow();
    expect(() => parseModelZones({ ...zones8x8, sections: [] })).toThrow();
    const [first, ...others] = zones8x8.sections;
    const brokenOutline = { ...first, outline: first.outline.slice(0, 2) };
    expect(() => parseModelZones({ ...zones8x8, sections: [brokenOutline, ...others] })).toThrow();
  });
});
