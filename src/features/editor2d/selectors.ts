import type { Configuration, Layer, SectionDesign } from '@/core/model/configuration';
import type { ConfiguratorState } from '@/core/store/configuratorStore';

/** Store reads shared by the editor's components, gestures and shortcuts. */

export function findLayer(
  configuration: Configuration,
  sectionId: string,
  layerId: string,
): Layer | undefined {
  return configuration.sections[sectionId]?.layers.find((layer) => layer.id === layerId);
}

const NO_IDS: string[] = [];

/** Elements that can be grabbed on the canvas, bottom → top (locked ones are edited from the layer list). */
export function selectableLayerIds(design: SectionDesign | undefined): string[] {
  return design ? design.layers.filter((layer) => !layer.locked).map((layer) => layer.id) : NO_IDS;
}

/** The selected element of the active panel, or null. */
export function selectedLayer(state: ConfiguratorState): Layer | null {
  const { activeSectionId, selectedLayerId } = state.ui;
  if (!selectedLayerId) return null;
  return findLayer(state.configuration, activeSectionId, selectedLayerId) ?? null;
}
