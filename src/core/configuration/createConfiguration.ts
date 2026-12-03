import { createTextLayer } from '@/core/configuration/layers';
import { defaultOptionSelections } from '@/core/configuration/options';
import { getSectionContext } from '@/core/configuration/sections';
import {
  CONFIGURATION_SCHEMA_VERSION,
  type Configuration,
  type SectionDesign,
} from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import { createId } from '@/lib/ids';

/**
 * A brand-new configuration with default options. With `starter`, the product's starter
 * design (backgrounds + placeholder texts) is applied so the first preview isn't blank.
 */
export function createConfiguration(
  product: ProductDefinition,
  { starter = true }: { starter?: boolean } = {},
): Configuration {
  const options = defaultOptionSelections(product);

  const sections: Record<string, SectionDesign> = {};
  for (const section of product.sections) {
    const group = product.sectionGroups.find((g) => g.id === section.groupId);
    sections[section.id] = { background: group?.defaultBackground ?? '#ffffff', layers: [] };
  }

  if (starter && product.starterDesign) {
    const { backgrounds = {}, texts } = product.starterDesign;
    for (const [sectionId, color] of Object.entries(backgrounds)) {
      if (sections[sectionId]) sections[sectionId].background = color;
    }
    for (const text of texts) {
      if (!sections[text.sectionId]) continue;
      const context = getSectionContext(product, options, text.sectionId);
      sections[text.sectionId].layers.push(
        createTextLayer(context, {
          text: text.text,
          color: text.color,
          fontFamily: text.fontFamily,
          fontWeight: text.fontWeight,
          fontSize: text.sizeRatio * context.size.height,
          x: context.size.width / 2,
          y: text.centerY * context.size.height,
        }),
      );
    }
  }

  return {
    schemaVersion: CONFIGURATION_SCHEMA_VERSION,
    id: createId('cfg'),
    productId: product.id,
    options,
    quantity: 1,
    sections,
    assets: {},
    updatedAt: new Date().toISOString(),
  };
}
