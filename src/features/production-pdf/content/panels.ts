import { getSectionContext } from '@/core/configuration/sections';
import { sectionStats, type SectionStats } from '@/core/configuration/summary';
import { insetPolygon } from '@/core/geometry/polygon';
import type { Configuration, SectionDesign } from '@/core/model/configuration';
import type { Point2, ProductDefinition, SectionDefinition, Size2 } from '@/core/model/product';

/** Everything the PDF shows about one printed panel for the selected options. */
export interface PanelSummary {
  section: SectionDefinition;
  groupLabel: string;
  design: SectionDesign;
  /** Printed size in millimetres. */
  size: Size2;
  /** Printable outline, in millimetres from the top-left of the panel's frame. */
  outline: Point2[];
  /** Safe-area outline in millimetres; empty when the panel is too small for one. */
  safeArea: Point2[];
  stats: SectionStats;
}

/** Panels in product order (e.g. the four peaks, then the four valances). */
export function describePanels(product: ProductDefinition, configuration: Configuration): PanelSummary[] {
  return product.sections.flatMap((section) => {
    const design = configuration.sections[section.id];
    if (!design) return [];
    const { size, outline } = getSectionContext(product, configuration.options, section.id);
    const group = product.sectionGroups.find((candidate) => candidate.id === section.groupId);
    return [
      {
        section,
        groupLabel: group?.label ?? section.groupId,
        design,
        size,
        outline,
        safeArea: insetPolygon(outline, product.design.safeAreaMm),
        stats: sectionStats(design),
      },
    ];
  });
}
