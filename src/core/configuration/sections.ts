import { resolveModel, type OptionSelections } from '@/core/configuration/options';
import { findZone, zoneDesignSize, zoneOutlineMm } from '@/core/geometry/sectionSpace';
import type {
  ModelDefinition,
  Point2,
  PrintZone,
  ProductDefinition,
  SectionDefinition,
  Size2,
} from '@/core/model/product';

/**
 * Everything needed to edit/render one section for the current selections:
 * its print zone in the active model and its design space in millimeters.
 */
export interface SectionContext {
  section: SectionDefinition;
  model: ModelDefinition;
  zone: PrintZone;
  /** Design space size in millimeters (true panel aspect ratio). */
  size: Size2;
  /** Printable outline in design millimeters. */
  outline: Point2[];
}

export function getSectionDefinition(product: ProductDefinition, sectionId: string): SectionDefinition {
  const section = product.sections.find((s) => s.id === sectionId);
  if (!section) throw new Error(`Unknown section "${sectionId}"`);
  return section;
}

export function getSectionContext(
  product: ProductDefinition,
  options: OptionSelections,
  sectionId: string,
): SectionContext {
  const model = resolveModel(product, options);
  const zone = findZone(model, sectionId);
  if (!zone) throw new Error(`Model "${model.id}" has no print zone for section "${sectionId}"`);
  const size = zoneDesignSize(zone, model);
  return {
    section: getSectionDefinition(product, sectionId),
    model,
    zone,
    size,
    outline: zoneOutlineMm(zone, size),
  };
}

/** Design sizes of every section for the given selections. */
export function getDesignSizes(product: ProductDefinition, options: OptionSelections): Record<string, Size2> {
  const model = resolveModel(product, options);
  return Object.fromEntries(
    product.sections.map((section) => {
      const zone = findZone(model, section.id);
      if (!zone) throw new Error(`Model "${model.id}" has no print zone for section "${section.id}"`);
      return [section.id, zoneDesignSize(zone, model)];
    }),
  );
}

export function sectionGroupOf(product: ProductDefinition, sectionId: string) {
  const section = getSectionDefinition(product, sectionId);
  return product.sectionGroups.find((group) => group.id === section.groupId);
}
