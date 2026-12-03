import { activeSelections } from '@/core/configuration/options';
import type { Configuration, SectionDesign } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';

/** Read-only summaries of a configuration, used by pricing requests, cart properties and the PDF. */

export interface SectionStats {
  images: number;
  texts: number;
  /** True when the panel carries any artwork (not just a background colour). */
  hasArtwork: boolean;
}

export function sectionStats(design: SectionDesign): SectionStats {
  const images = design.layers.filter((layer) => layer.type === 'image').length;
  const texts = design.layers.filter((layer) => layer.type === 'text').length;
  return { images, texts, hasArtwork: images + texts > 0 };
}

export interface DesignStats {
  perSection: Record<string, SectionStats>;
  images: number;
  texts: number;
  /** Ids of sections that carry artwork, in product order. */
  customizedSections: string[];
}

export function designStats(product: ProductDefinition, configuration: Configuration): DesignStats {
  const perSection: Record<string, SectionStats> = {};
  let images = 0;
  let texts = 0;
  const customizedSections: string[] = [];
  for (const section of product.sections) {
    const design = configuration.sections[section.id];
    if (!design) continue;
    const stats = sectionStats(design);
    perSection[section.id] = stats;
    images += stats.images;
    texts += stats.texts;
    if (stats.hasArtwork) customizedSections.push(section.id);
  }
  return { perSection, images, texts, customizedSections };
}

/** Active option selections as label/value pairs ("Tent size" → "8 × 8 ft"). */
export function describeSelections(
  product: ProductDefinition,
  configuration: Configuration,
): Array<{ groupId: string; label: string; value: string }> {
  return activeSelections(product, configuration.options)
    .filter(({ values, group }) => values.length > 0 || group.selection === 'multi')
    .map(({ group, values }) => ({
      groupId: group.id,
      label: group.label,
      value: values.length ? values.map((value) => value.label).join(', ') : 'None',
    }));
}

/** One-line description of a panel's design: "#1f3a5f · 1 logo · 2 texts". */
export function describeSectionDesign(design: SectionDesign): string {
  const { images, texts } = sectionStats(design);
  const parts = [design.background.toUpperCase()];
  if (images) parts.push(`${images} logo${images > 1 ? 's' : ''}`);
  if (texts) parts.push(`${texts} text${texts > 1 ? 's' : ''}`);
  if (!images && !texts) parts.push('colour only');
  return parts.join(' · ');
}

/** Compact design summary for a cart line: "3 of 8 panels customized (2 logos, 3 texts)". */
export function describeDesign(product: ProductDefinition, configuration: Configuration): string {
  const stats = designStats(product, configuration);
  const total = product.sections.length;
  if (!stats.customizedSections.length) return `Solid colours on all ${total} panels`;
  const elements = [
    stats.images && `${stats.images} logo${stats.images > 1 ? 's' : ''}`,
    stats.texts && `${stats.texts} text${stats.texts > 1 ? 's' : ''}`,
  ]
    .filter(Boolean)
    .join(', ');
  return `${stats.customizedSections.length} of ${total} panels customized (${elements})`;
}
