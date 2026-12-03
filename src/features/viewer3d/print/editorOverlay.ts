import type { AtlasHighlight } from '@/core/rendering/printAtlas';
import type { ConfiguratorState } from '@/core/store/configuratorStore';
import { isDesignStep } from '@/features/viewer3d/designStep';

/** Editor feedback painted into the print texture: hovered/active panel and selected element. */
export interface EditorOverlay {
  highlights: AtlasHighlight[];
  selectedLayer: { sectionId: string; layerId: string } | null;
  /** Changes exactly when the painted overlay changes (lets the painter skip redraws). */
  key: string;
}

const NO_OVERLAY: EditorOverlay = { highlights: [], selectedLayer: null, key: 'none' };

/** Only while designing – and never in product shots, which must show the print alone. */
export function editorOverlay({ product, ui }: Pick<ConfiguratorState, 'product' | 'ui'>): EditorOverlay {
  if (ui.captureMode || !isDesignStep(product, ui.stepId)) return NO_OVERLAY;
  const { activeSectionId, hoveredSectionId, selectedLayerId } = ui;
  const hovered = hoveredSectionId !== activeSectionId ? hoveredSectionId : null;
  const highlights: AtlasHighlight[] = [{ sectionId: activeSectionId, style: 'selected' }];
  if (hovered) highlights.unshift({ sectionId: hovered, style: 'hover' });
  return {
    highlights,
    selectedLayer: selectedLayerId ? { sectionId: activeSectionId, layerId: selectedLayerId } : null,
    key: `${activeSectionId}|${hovered}|${selectedLayerId}`,
  };
}
