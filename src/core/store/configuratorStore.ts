import { createStore, type StoreApi } from 'zustand/vanilla';
import { createConfiguration } from '@/core/configuration/createConfiguration';
import {
  cloneLayer,
  createImageLayer,
  createTextLayer,
  rescaleLayers,
  scaleLayer,
} from '@/core/configuration/layers';
import { getOptionGroup, sanitizeOptionSelections } from '@/core/configuration/options';
import { getDesignSizes, getSectionContext } from '@/core/configuration/sections';
import type {
  Configuration,
  ImageAsset,
  Layer,
  LayerPatch,
  SectionDesign,
  TextLayer,
} from '@/core/model/configuration';
import type { ProductDefinition, Size2 } from '@/core/model/product';
import type { LengthUnit } from '@/lib/units';

/**
 * The configurator store – the single source of truth shared by the 2D editor, the 3D
 * viewer, the options panel, pricing, cart and PDF.
 *
 *  - `configuration`  the customer's design (serializable, versioned, priced, persisted)
 *  - `history`        explicit undo/redo of configuration snapshots
 *  - `ui`             editor state that is NOT part of the order (selection, view, step…)
 *  - `actions`        the only way to change anything (stable object, never re-renders)
 *
 * It is a vanilla zustand store created per product (see ConfiguratorStoreProvider), so
 * several configurators can live on one page and tests can create isolated instances.
 */

export type ViewMode = 'split' | '3d' | '2d';
export type InteractionSource = '2d' | '3d';

export interface UiState {
  stepId: string;
  activeSectionId: string;
  selectedLayerId: string | null;
  hoveredSectionId: string | null;
  viewMode: ViewMode;
  showGuides: boolean;
  unit: LengthUnit;
  /** Bumped to ask the 3D camera to frame a section (null = the whole product). */
  cameraFocus: { sectionId: string | null; nonce: number };
  /** Non-null while an element is being dragged/transformed in 2D or 3D. */
  interaction: { source: InteractionSource } | null;
  /** True while clean screenshots are captured (PDF): editor-only overlays are hidden. */
  captureMode: boolean;
}

export interface HistoryState {
  past: Configuration[];
  future: Configuration[];
  /** Configuration when the current interaction began – committed as ONE undo step. */
  interactionStart: Configuration | null;
}

export interface ConfiguratorActions {
  // Options ------------------------------------------------------------------------------
  setOption(groupId: string, value: string | string[]): void;
  toggleOptionValue(groupId: string, valueId: string): void;
  setQuantity(quantity: number): void;

  // Sections -----------------------------------------------------------------------------
  selectSection(sectionId: string, options?: { focusCamera?: boolean }): void;
  hoverSection(sectionId: string | null): void;
  setSectionBackground(sectionId: string, color: string): void;
  applyBackground(color: string, sectionIds: readonly string[]): void;
  copySectionDesign(fromSectionId: string, toSectionIds: readonly string[]): void;
  clearSection(sectionId: string): void;

  // Elements -----------------------------------------------------------------------------
  /** Adds an image element (registering the asset). Returns the new layer id, or null if the panel is full. */
  addImageLayer(sectionId: string, asset: ImageAsset): string | null;
  addTextLayer(sectionId: string, init?: Partial<Omit<TextLayer, 'id' | 'type'>>): string | null;
  /** `transient` updates (live drag) skip the undo history – wrap them in begin/endInteraction. */
  updateLayer(sectionId: string, layerId: string, patch: LayerPatch, options?: { transient?: boolean }): void;
  scaleLayerBy(sectionId: string, layerId: string, factor: number): void;
  removeLayer(sectionId: string, layerId: string): void;
  duplicateLayer(sectionId: string, layerId: string): void;
  moveLayer(sectionId: string, layerId: string, direction: 'up' | 'down' | 'top' | 'bottom'): void;
  /** Selects an element; passing `sectionId` also activates that section (e.g. a click in 3D). */
  selectLayer(layerId: string | null, sectionId?: string): void;

  // Interactions & history ---------------------------------------------------------------
  beginInteraction(source: InteractionSource): void;
  endInteraction(): void;
  undo(): void;
  redo(): void;

  // UI -----------------------------------------------------------------------------------
  setStep(stepId: string): void;
  setViewMode(mode: ViewMode): void;
  setShowGuides(show: boolean): void;
  setUnit(unit: LengthUnit): void;
  focusCamera(sectionId: string | null): void;
  setCaptureMode(on: boolean): void;

  // Documents ----------------------------------------------------------------------------
  loadConfiguration(configuration: Configuration): void;
  resetConfiguration(options?: { starter?: boolean }): void;
}

export interface ConfiguratorState {
  product: ProductDefinition;
  configuration: Configuration;
  history: HistoryState;
  ui: UiState;
  actions: ConfiguratorActions;
}

export type ConfiguratorStore = StoreApi<ConfiguratorState>;

const HISTORY_LIMIT = 100;

// ---------------------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------------------
function stamp(configuration: Configuration): Configuration {
  return { ...configuration, updatedAt: new Date().toISOString() };
}

function updateSection(
  configuration: Configuration,
  sectionId: string,
  recipe: (design: SectionDesign) => SectionDesign,
): Configuration {
  const design = configuration.sections[sectionId];
  if (!design) return configuration;
  const next = recipe(design);
  return next === design
    ? configuration
    : { ...configuration, sections: { ...configuration.sections, [sectionId]: next } };
}

function updateLayers(
  configuration: Configuration,
  sectionId: string,
  recipe: (layers: Layer[]) => Layer[],
): Configuration {
  return updateSection(configuration, sectionId, (design) => {
    const layers = recipe(design.layers);
    return layers === design.layers ? design : { ...design, layers };
  });
}

function firstLine(text: string): string {
  return text.split('\n')[0].trim().slice(0, 40) || 'Text';
}

/** Applies a patch while preserving invariants (image aspect ratio, minimum sizes). */
function patchLayer(layer: Layer, patch: LayerPatch, minElementMm: number): Layer {
  const next = { ...layer, ...patch } as Layer;
  if (layer.type === 'image' && next.type === 'image') {
    // An image is never distorted: the height follows the width (also when a patch carries both).
    const aspect = layer.width / layer.height;
    if ('width' in patch) next.height = next.width / aspect;
    else if ('height' in patch) next.width = next.height * aspect;
    const shortest = Math.min(next.width, next.height);
    if (shortest < minElementMm) {
      next.width *= minElementMm / shortest;
      next.height *= minElementMm / shortest;
    }
  }
  if (layer.type === 'text' && next.type === 'text') {
    next.fontSize = Math.max(next.fontSize, minElementMm / 4);
    if ('text' in patch && layer.name === firstLine(layer.text)) next.name = firstLine(next.text);
  }
  return next;
}

function sameSize(a: Size2 | undefined, b: Size2 | undefined): boolean {
  return !!a && !!b && Math.abs(a.width - b.width) < 1e-6 && Math.abs(a.height - b.height) < 1e-6;
}

function initialUi(product: ProductDefinition): UiState {
  return {
    stepId: product.steps[0]?.id ?? 'design',
    activeSectionId: product.sections[0].id,
    selectedLayerId: null,
    hoveredSectionId: null,
    viewMode: 'split',
    showGuides: true,
    unit: 'in',
    cameraFocus: { sectionId: null, nonce: 0 },
    interaction: null,
    captureMode: false,
  };
}

// ---------------------------------------------------------------------------------------
// Store factory
// ---------------------------------------------------------------------------------------
export function createConfiguratorStore(
  product: ProductDefinition,
  initialConfiguration: Configuration = createConfiguration(product),
): ConfiguratorStore {
  return createStore<ConfiguratorState>()((set, get) => {
    /** Applies a change as ONE undoable step. */
    const commit = (recipe: (configuration: Configuration) => Configuration): void => {
      const { configuration, history } = get();
      const next = recipe(configuration);
      if (next === configuration) return;
      set({
        configuration: stamp(next),
        history: { ...history, past: [...history.past, configuration].slice(-HISTORY_LIMIT), future: [] },
      });
    };

    /** Applies a change without an undo step (live drag/transform updates). */
    const commitLive = (recipe: (configuration: Configuration) => Configuration): void => {
      const { configuration } = get();
      const next = recipe(configuration);
      if (next !== configuration) set({ configuration: stamp(next) });
    };

    const setUi = (patch: Partial<UiState>): void => set((state) => ({ ui: { ...state.ui, ...patch } }));

    /** After undo/redo/load the selected element may no longer exist. */
    const repairSelection = (): void => {
      const { configuration, ui } = get();
      const active = configuration.sections[ui.activeSectionId];
      if (ui.selectedLayerId && !active?.layers.some((layer) => layer.id === ui.selectedLayerId)) {
        setUi({ selectedLayerId: null });
      }
    };

    const addLayer = (sectionId: string, layer: Layer, asset?: ImageAsset): string | null => {
      const design = get().configuration.sections[sectionId];
      if (!design || design.layers.length >= product.design.maxLayersPerSection) return null;
      commit((configuration) => {
        const withAsset = asset
          ? { ...configuration, assets: { ...configuration.assets, [asset.id]: asset } }
          : configuration;
        return updateLayers(withAsset, sectionId, (layers) => [...layers, layer]);
      });
      setUi({ activeSectionId: sectionId, selectedLayerId: layer.id });
      return layer.id;
    };

    const actions: ConfiguratorActions = {
      // Options ----------------------------------------------------------------------------
      setOption(groupId, value) {
        if (!getOptionGroup(product, groupId)) return;
        commit((configuration) => {
          const options = sanitizeOptionSelections(product, { ...configuration.options, [groupId]: value });
          if (JSON.stringify(options) === JSON.stringify(configuration.options)) return configuration;

          // A different model means different panel sizes: keep every element's relative
          // placement and scale it uniformly (never stretched).
          const from = getDesignSizes(product, configuration.options);
          const to = getDesignSizes(product, options);
          const sections: Configuration['sections'] = {};
          for (const [sectionId, design] of Object.entries(configuration.sections)) {
            sections[sectionId] = sameSize(from[sectionId], to[sectionId])
              ? design
              : { ...design, layers: rescaleLayers(design.layers, from[sectionId], to[sectionId]) };
          }
          return { ...configuration, options, sections };
        });
      },

      toggleOptionValue(groupId, valueId) {
        const current = get().configuration.options[groupId];
        const list = Array.isArray(current) ? current : current ? [current] : [];
        actions.setOption(
          groupId,
          list.includes(valueId) ? list.filter((id) => id !== valueId) : [...list, valueId],
        );
      },

      setQuantity(quantity) {
        const clamped = Math.min(999, Math.max(1, Math.round(quantity) || 1));
        commit((configuration) =>
          configuration.quantity === clamped ? configuration : { ...configuration, quantity: clamped },
        );
      },

      // Sections ---------------------------------------------------------------------------
      selectSection(sectionId, { focusCamera = true } = {}) {
        const { ui } = get();
        setUi({
          activeSectionId: sectionId,
          selectedLayerId: sectionId === ui.activeSectionId ? ui.selectedLayerId : null,
          cameraFocus: focusCamera ? { sectionId, nonce: ui.cameraFocus.nonce + 1 } : ui.cameraFocus,
        });
      },

      hoverSection(sectionId) {
        if (get().ui.hoveredSectionId !== sectionId) setUi({ hoveredSectionId: sectionId });
      },

      setSectionBackground(sectionId, color) {
        commit((configuration) =>
          updateSection(configuration, sectionId, (design) =>
            design.background === color ? design : { ...design, background: color },
          ),
        );
      },

      applyBackground(color, sectionIds) {
        commit((configuration) =>
          sectionIds.reduce(
            (acc, sectionId) =>
              updateSection(acc, sectionId, (design) =>
                design.background === color ? design : { ...design, background: color },
              ),
            configuration,
          ),
        );
      },

      copySectionDesign(fromSectionId, toSectionIds) {
        commit((configuration) => {
          const source = configuration.sections[fromSectionId];
          if (!source) return configuration;
          const sizes = getDesignSizes(product, configuration.options);
          return toSectionIds
            .filter((id) => id !== fromSectionId)
            .reduce(
              (acc, targetId) =>
                updateSection(acc, targetId, () => ({
                  background: source.background,
                  layers: rescaleLayers(
                    source.layers.map((layer) => cloneLayer(layer)),
                    sizes[fromSectionId],
                    sizes[targetId],
                  ),
                })),
              configuration,
            );
        });
      },

      clearSection(sectionId) {
        commit((configuration) =>
          updateLayers(configuration, sectionId, (layers) => (layers.length ? [] : layers)),
        );
        repairSelection();
      },

      // Elements ---------------------------------------------------------------------------
      addImageLayer(sectionId, asset) {
        const context = getSectionContext(product, get().configuration.options, sectionId);
        return addLayer(sectionId, createImageLayer(asset, context), asset);
      },

      addTextLayer(sectionId, init = {}) {
        const context = getSectionContext(product, get().configuration.options, sectionId);
        const layer = createTextLayer(context, { fontFamily: product.design.defaultFont, ...init });
        return addLayer(sectionId, layer);
      },

      updateLayer(sectionId, layerId, patch, { transient = false } = {}) {
        const apply = transient ? commitLive : commit;
        apply((configuration) =>
          updateLayers(configuration, sectionId, (layers) => {
            const index = layers.findIndex((layer) => layer.id === layerId);
            if (index < 0) return layers;
            const next = [...layers];
            next[index] = patchLayer(layers[index], patch, product.design.minElementMm);
            return next;
          }),
        );
      },

      scaleLayerBy(sectionId, layerId, factor) {
        commit((configuration) =>
          updateLayers(configuration, sectionId, (layers) =>
            // Unchanged layers (unknown id) commit nothing: no empty undo step.
            layers.some((layer) => layer.id === layerId)
              ? layers.map((layer) => (layer.id === layerId ? scaleLayer(layer, factor) : layer))
              : layers,
          ),
        );
      },

      removeLayer(sectionId, layerId) {
        commit((configuration) =>
          updateLayers(configuration, sectionId, (layers) =>
            layers.some((layer) => layer.id === layerId)
              ? layers.filter((layer) => layer.id !== layerId)
              : layers,
          ),
        );
        repairSelection();
      },

      duplicateLayer(sectionId, layerId) {
        const design = get().configuration.sections[sectionId];
        const original = design?.layers.find((layer) => layer.id === layerId);
        if (!original) return;
        const { size } = getSectionContext(product, get().configuration.options, sectionId);
        const offset = Math.min(size.width, size.height) * 0.04;
        addLayer(sectionId, cloneLayer(original, [offset, offset]));
      },

      moveLayer(sectionId, layerId, direction) {
        commit((configuration) =>
          updateLayers(configuration, sectionId, (layers) => {
            const index = layers.findIndex((layer) => layer.id === layerId);
            if (index < 0) return layers;
            const target =
              direction === 'top'
                ? layers.length - 1
                : direction === 'bottom'
                  ? 0
                  : Math.min(layers.length - 1, Math.max(0, index + (direction === 'up' ? 1 : -1)));
            if (target === index) return layers;
            const next = [...layers];
            const [layer] = next.splice(index, 1);
            next.splice(target, 0, layer);
            return next;
          }),
        );
      },

      selectLayer(layerId, sectionId) {
        setUi(
          sectionId ? { selectedLayerId: layerId, activeSectionId: sectionId } : { selectedLayerId: layerId },
        );
      },

      // Interactions & history -------------------------------------------------------------
      beginInteraction(source) {
        const { configuration, history } = get();
        set({ history: { ...history, interactionStart: configuration } });
        setUi({ interaction: { source } });
      },

      endInteraction() {
        const { configuration, history } = get();
        const start = history.interactionStart;
        const changed = start !== null && start !== configuration;
        set({
          history: {
            past: changed ? [...history.past, start].slice(-HISTORY_LIMIT) : history.past,
            future: changed ? [] : history.future,
            interactionStart: null,
          },
        });
        setUi({ interaction: null });
      },

      undo() {
        const { configuration, history } = get();
        const previous = history.past.at(-1);
        if (!previous) return;
        set({
          configuration: previous,
          history: {
            past: history.past.slice(0, -1),
            future: [configuration, ...history.future],
            interactionStart: null,
          },
        });
        repairSelection();
      },

      redo() {
        const { configuration, history } = get();
        const [next, ...future] = history.future;
        if (!next) return;
        set({
          configuration: next,
          history: {
            past: [...history.past, configuration].slice(-HISTORY_LIMIT),
            future,
            interactionStart: null,
          },
        });
        repairSelection();
      },

      // UI ---------------------------------------------------------------------------------
      setStep: (stepId) => setUi({ stepId }),
      setViewMode: (viewMode) => setUi({ viewMode }),
      setShowGuides: (showGuides) => setUi({ showGuides }),
      setUnit: (unit) => setUi({ unit }),
      focusCamera(sectionId) {
        setUi({ cameraFocus: { sectionId, nonce: get().ui.cameraFocus.nonce + 1 } });
      },
      setCaptureMode: (captureMode) => setUi({ captureMode }),

      // Documents --------------------------------------------------------------------------
      loadConfiguration(configuration) {
        set({ configuration, history: { past: [], future: [], interactionStart: null } });
        setUi({ selectedLayerId: null, hoveredSectionId: null });
      },

      resetConfiguration({ starter = false } = {}) {
        commit(() => createConfiguration(product, { starter }));
        setUi({ selectedLayerId: null });
      },
    };

    return {
      product,
      configuration: initialConfiguration,
      history: { past: [], future: [], interactionStart: null },
      ui: initialUi(product),
      actions,
    };
  });
}
