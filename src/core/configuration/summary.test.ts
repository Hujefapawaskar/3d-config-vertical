import { describe, expect, it } from 'vitest';
import {
  describeDesign,
  describeSectionDesign,
  describeSelections,
  designStats,
  sectionStats,
} from '@/core/configuration/summary';
import type { Configuration } from '@/core/model/configuration';
import { canopyTent } from '@/products/canopy-tent/product';
import { blankConfiguration, imageLayer, textLayer, withLayers } from '@/test/fixtures';

const withOptions = (options: Configuration['options']): Configuration => {
  const configuration = blankConfiguration();
  return { ...configuration, options: { ...configuration.options, ...options } };
};

/** A logo and two texts on the back valance, one text on the front peak. */
const decorated = withLayers(blankConfiguration(), {
  'valance-back': [imageLayer(), textLayer({ id: 'lyr_a' }), textLayer({ id: 'lyr_b' })],
  'roof-front': [textLayer({ id: 'lyr_c' })],
});

describe('designStats', () => {
  it('counts images and texts per panel and in total', () => {
    const stats = designStats(canopyTent, decorated);
    expect(stats.perSection['valance-back']).toEqual({ images: 1, texts: 2, hasArtwork: true });
    expect(stats.perSection['roof-left']).toEqual({ images: 0, texts: 0, hasArtwork: false });
    expect(stats).toMatchObject({ images: 1, texts: 3 });
  });

  it('lists customized panels in product order', () => {
    expect(designStats(canopyTent, decorated).customizedSections).toEqual(['roof-front', 'valance-back']);
  });

  it('skips sections missing from the configuration', () => {
    const { 'roof-front': _dropped, ...sections } = decorated.sections;
    const stats = designStats(canopyTent, { ...decorated, sections });
    expect(stats.perSection).not.toHaveProperty('roof-front');
    expect(stats.customizedSections).toEqual(['valance-back']);
  });
});

describe('sectionStats', () => {
  it('reports a colour-only panel as having no artwork', () => {
    expect(sectionStats({ background: '#000000', layers: [] })).toEqual({
      images: 0,
      texts: 0,
      hasArtwork: false,
    });
  });
});

describe('describeSelections', () => {
  it('labels every active group with its selected value', () => {
    expect(describeSelections(canopyTent, blankConfiguration())).toEqual([
      { groupId: 'size', label: 'Tent size', value: '8 × 8 ft' },
      { groupId: 'frame', label: 'Frame', value: 'Aluminium hex frame' },
      { groupId: 'frameColor', label: 'Frame finish', value: 'Silver anodized' },
      { groupId: 'production', label: 'Production time', value: 'Standard' },
      { groupId: 'addons', label: 'Accessories', value: 'None' },
    ]);
  });

  it('leaves out the finish of a canopy-only tent', () => {
    const selections = describeSelections(
      canopyTent,
      withOptions({ frame: 'canopy-only', frameColor: 'black' }),
    );
    expect(selections.map((selection) => selection.groupId)).toEqual([
      'size',
      'frame',
      'production',
      'addons',
    ]);
  });

  it('joins accessories in catalogue order', () => {
    const [accessories] = describeSelections(
      canopyTent,
      withOptions({ addons: ['stake-kit', 'sandbags'] }),
    ).slice(-1);
    expect(accessories.value).toBe('Sandbag weights (set of 4), Stake & rope kit');
  });
});

describe('describeSectionDesign', () => {
  it('summarizes a panel in one line', () => {
    expect(describeSectionDesign({ background: '#14213d', layers: [] })).toBe('#14213D · colour only');
    expect(describeSectionDesign(decorated.sections['valance-back'])).toBe('#FCA311 · 1 logo · 2 texts');
    expect(
      describeSectionDesign({ background: '#ffffff', layers: [imageLayer(), imageLayer({ id: 'b' })] }),
    ).toBe('#FFFFFF · 2 logos');
  });
});

describe('describeDesign', () => {
  it('summarizes the whole design for the cart', () => {
    expect(describeDesign(canopyTent, blankConfiguration())).toBe('Solid colours on all 8 panels');
    expect(describeDesign(canopyTent, decorated)).toBe('2 of 8 panels customized (1 logo, 3 texts)');
  });

  it('only mentions the kinds of elements that are present', () => {
    const textOnly = withLayers(blankConfiguration(), { 'roof-left': [textLayer()] });
    const logosOnly = withLayers(blankConfiguration(), {
      'roof-left': [imageLayer(), imageLayer({ id: 'b' })],
    });
    expect(describeDesign(canopyTent, textOnly)).toBe('1 of 8 panels customized (1 text)');
    expect(describeDesign(canopyTent, logosOnly)).toBe('1 of 8 panels customized (2 logos)');
  });
});
