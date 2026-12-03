import { describe, expect, it } from 'vitest';
import { defaultOptionSelections } from '@/core/configuration/options';
import { getDesignSizes, getSectionContext, sectionGroupOf } from '@/core/configuration/sections';
import { findZone, zoneDesignSize, zoneOutlineMm } from '@/core/geometry/sectionSpace';
import { canopyTent } from '@/products/canopy-tent/product';

const defaults = defaultOptionSelections(canopyTent);

describe('getSectionContext', () => {
  it('describes a section in the model of the selected size, in millimetres', () => {
    const model = canopyTent.models['5x5'];
    const context = getSectionContext(canopyTent, { ...defaults, size: '5x5' }, 'valance-left');
    const zone = findZone(model, 'valance-left');
    expect(context.model).toBe(model);
    expect(context.zone).toBe(zone);
    expect(context.section).toMatchObject({ id: 'valance-left', groupId: 'valance' });
    if (!zone) throw new Error('The 5×5 model has a left valance');
    expect(context.size).toEqual(zoneDesignSize(zone, model));
    expect(context.outline).toEqual(zoneOutlineMm(zone, context.size));
  });

  it('grows with the tent size', () => {
    const small = getSectionContext(canopyTent, { ...defaults, size: '5x5' }, 'roof-front').size;
    const large = getSectionContext(canopyTent, { ...defaults, size: '8x8' }, 'roof-front').size;
    expect(large.width).toBeGreaterThan(small.width * 1.5);
  });

  it('rejects an unknown section', () => {
    expect(() => getSectionContext(canopyTent, defaults, 'sidewall')).toThrow(/"sidewall"/);
  });
});

describe('getDesignSizes', () => {
  it('gives the size of every section for the selected model', () => {
    const sizes = getDesignSizes(canopyTent, defaults);
    expect(Object.keys(sizes)).toEqual(canopyTent.sections.map((section) => section.id));
    for (const section of canopyTent.sections) {
      expect(sizes[section.id]).toEqual(getSectionContext(canopyTent, defaults, section.id).size);
    }
  });

  it('makes valances long thin strips and peaks wider than tall', () => {
    const sizes = getDesignSizes(canopyTent, defaults);
    expect(sizes['valance-front'].width / sizes['valance-front'].height).toBeGreaterThan(5);
    expect(sizes['roof-front'].width).toBeGreaterThan(sizes['roof-front'].height);
  });
});

describe('sectionGroupOf', () => {
  it('returns the group of a section', () => {
    expect(sectionGroupOf(canopyTent, 'roof-back')?.id).toBe('roof');
    expect(sectionGroupOf(canopyTent, 'valance-right')?.id).toBe('valance');
  });
});
