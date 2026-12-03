import { useContext, useMemo } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { resolveEffects, resolveModel } from '@/core/configuration/options';
import { getDesignSizes, getSectionContext, type SectionContext } from '@/core/configuration/sections';
import type { Layer, SectionDesign } from '@/core/model/configuration';
import type { ModelDefinition, OptionEffects, Size2 } from '@/core/model/product';
import type { ConfiguratorState, ConfiguratorStore, UiState } from '@/core/store/configuratorStore';
import { ConfiguratorStoreContext } from '@/core/store/storeContext';

/**
 * React hooks over the configurator store.
 * Selectors must return stable values: select primitives or existing objects, and use
 * `useShallow` (or the memoized hooks below) when combining several values.
 */

export function useConfiguratorStoreApi(): ConfiguratorStore {
  const store = useContext(ConfiguratorStoreContext);
  if (!store) throw new Error('Configurator hooks must be used inside <ConfiguratorStoreProvider>');
  return store;
}

export function useConfigurator<T>(selector: (state: ConfiguratorState) => T): T {
  return useStore(useConfiguratorStoreApi(), selector);
}

export const useConfiguratorActions = () => useConfigurator((state) => state.actions);
export const useProduct = () => useConfigurator((state) => state.product);
export const useConfiguration = () => useConfigurator((state) => state.configuration);

export function useUi<T>(selector: (ui: UiState) => T): T {
  return useConfigurator((state) => selector(state.ui));
}

export function useHistoryAvailability(): { canUndo: boolean; canRedo: boolean } {
  return useConfigurator(
    useShallow((state) => ({
      canUndo: state.history.past.length > 0,
      canRedo: state.history.future.length > 0,
    })),
  );
}

/** The 3D model / print zones for the current options. */
export function useActiveModel(): ModelDefinition {
  const product = useProduct();
  const options = useConfigurator((state) => state.configuration.options);
  return useMemo(() => resolveModel(product, options), [product, options]);
}

export function useOptionEffects(): OptionEffects {
  const product = useProduct();
  const options = useConfigurator((state) => state.configuration.options);
  return useMemo(() => resolveEffects(product, options), [product, options]);
}

/** Design size (mm) of every section for the current model. */
export function useDesignSizes(): Record<string, Size2> {
  const product = useProduct();
  const options = useConfigurator((state) => state.configuration.options);
  return useMemo(() => getDesignSizes(product, options), [product, options]);
}

export function useSectionContext(sectionId: string): SectionContext {
  const product = useProduct();
  const options = useConfigurator((state) => state.configuration.options);
  return useMemo(() => getSectionContext(product, options, sectionId), [product, options, sectionId]);
}

export function useSectionDesign(sectionId: string): SectionDesign | undefined {
  return useConfigurator((state) => state.configuration.sections[sectionId]);
}

/** Active section id, its design and its geometry context. */
export function useActiveSection(): {
  sectionId: string;
  design: SectionDesign | undefined;
  context: SectionContext;
} {
  const sectionId = useUi((ui) => ui.activeSectionId);
  const design = useSectionDesign(sectionId);
  const context = useSectionContext(sectionId);
  return { sectionId, design, context };
}

export function useSelectedLayer(): Layer | null {
  return useConfigurator((state) => {
    const { activeSectionId, selectedLayerId } = state.ui;
    if (!selectedLayerId) return null;
    return (
      state.configuration.sections[activeSectionId]?.layers.find((layer) => layer.id === selectedLayerId) ??
      null
    );
  });
}
