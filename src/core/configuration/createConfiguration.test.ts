import { describe, expect, it } from 'vitest';
import { createConfiguration } from '@/core/configuration/createConfiguration';
import { ConfigurationSchema } from '@/core/configuration/schema';
import { pointInPolygon } from '@/core/geometry/polygon';
import { CONFIGURATION_SCHEMA_VERSION } from '@/core/model/configuration';
import { canopyTent } from '@/products/canopy-tent/product';
import { sectionContext } from '@/test/fixtures';

const starterTexts = canopyTent.starterDesign?.texts ?? [];

describe('createConfiguration', () => {
  const configuration = createConfiguration(canopyTent);

  it('starts with the default options, one tent and no uploads', () => {
    expect(configuration).toMatchObject({
      schemaVersion: CONFIGURATION_SCHEMA_VERSION,
      productId: canopyTent.id,
      quantity: 1,
      assets: {},
      options: { size: '8x8', frame: 'aluminum', frameColor: 'silver', production: 'standard', addons: [] },
    });
    expect(configuration.id).toMatch(/^cfg_[0-9a-z]+$/);
    expect(Number.isNaN(Date.parse(configuration.updatedAt))).toBe(false);
  });

  it('creates every section, in product order, with its group background', () => {
    const blank = createConfiguration(canopyTent, { starter: false });
    expect(Object.keys(blank.sections)).toEqual(canopyTent.sections.map((section) => section.id));
    for (const section of canopyTent.sections) {
      const group = canopyTent.sectionGroups.find((candidate) => candidate.id === section.groupId);
      expect(blank.sections[section.id]).toEqual({ background: group?.defaultBackground, layers: [] });
    }
  });

  it('places the starter texts centred inside their panels, sized from the panel height', () => {
    expect(starterTexts.length).toBeGreaterThan(0);
    for (const starter of starterTexts) {
      const context = sectionContext(starter.sectionId);
      const [layer] = configuration.sections[starter.sectionId].layers;
      expect(layer).toMatchObject({
        type: 'text',
        text: starter.text,
        color: starter.color,
        fontFamily: starter.fontFamily,
        fontWeight: starter.fontWeight,
      });
      if (layer.type !== 'text') throw new Error('Starter layers are texts');
      expect(layer.x).toBeCloseTo(context.size.width / 2, 9);
      expect(layer.y).toBeCloseTo(starter.centerY * context.size.height, 9);
      expect(layer.fontSize).toBeCloseTo(starter.sizeRatio * context.size.height, 9);
      expect(pointInPolygon([layer.x, layer.y], context.outline)).toBe(true);
    }
  });

  it('leaves the panels without starter text empty', () => {
    const decorated = new Set(starterTexts.map((starter) => starter.sectionId));
    for (const section of canopyTent.sections.filter((candidate) => !decorated.has(candidate.id))) {
      expect(configuration.sections[section.id].layers).toEqual([]);
    }
  });

  it('gives every configuration and every element a fresh id', () => {
    const other = createConfiguration(canopyTent);
    expect(other.id).not.toBe(configuration.id);
    const layerIds = [configuration, other].flatMap((config) =>
      Object.values(config.sections).flatMap((design) => design.layers.map((layer) => layer.id)),
    );
    expect(new Set(layerIds).size).toBe(layerIds.length);
  });

  it('produces data that satisfies its own schema', () => {
    expect(ConfigurationSchema.parse(JSON.parse(JSON.stringify(configuration)))).toEqual(configuration);
  });
});
