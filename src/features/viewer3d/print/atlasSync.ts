import { zoneDesignSize } from '@/core/geometry/sectionSpace';
import type { Configuration } from '@/core/model/configuration';
import type { ModelDefinition, PrintZone } from '@/core/model/product';
import { createImageLookup } from '@/core/rendering/imageCache';
import { renderLiningAtlas, renderPrintAtlas } from '@/core/rendering/printAtlas';
import { onRenderResourcesChanged } from '@/core/rendering/resources';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import type { AtlasSurface } from '@/features/viewer3d/print/atlasSurface';
import { editorOverlay } from '@/features/viewer3d/print/editorOverlay';

interface AtlasSyncOptions {
  store: ConfiguratorStore;
  model: ModelDefinition;
  print: AtlasSurface;
  lining: AtlasSurface | null;
  /** Grey multiply map of the baked fabric folds, or null for flat colours. */
  shading: CanvasImageSource | null;
  /** Called after a texture changed, to request a frame. */
  onPaint: () => void;
}

export interface AtlasSync {
  /** Repaints synchronously (before a capture) instead of on the next animation frame. */
  paintNow(): void;
  stop(): void;
}

/** What the print texture currently shows; any identity change means it is stale. */
interface PaintedPrint {
  sections: Configuration['sections'];
  assets: Configuration['assets'];
  overlayKey: string;
  resourcesVersion: number;
}

function backgroundsKey(zones: readonly PrintZone[], sections: Configuration['sections']): string {
  return zones.map((zone) => sections[zone.id]?.background).join('|');
}

/**
 * Keeps one model's print and lining textures in sync with the configuration – outside
 * React. Store changes and late-loading images/fonts are coalesced into at most one
 * repaint per animation frame, and a texture is only repainted and re-uploaded when what it
 * shows changed: dragging an element repaints the print, never the lining.
 */
export function startAtlasSync({
  store,
  model,
  print,
  lining,
  shading,
  onPaint,
}: AtlasSyncOptions): AtlasSync {
  const zones = model.zones.sections;
  const designSizes = Object.fromEntries(zones.map((zone) => [zone.id, zoneDesignSize(zone, model)]));
  let resourcesVersion = 0;
  let paintedPrint: PaintedPrint | null = null;
  let paintedBackgrounds: string | null = null;
  let frame = 0;

  function paint(): void {
    frame = 0;
    const state = store.getState();
    const { sections, assets } = state.configuration;
    const overlay = editorOverlay(state);
    let painted = false;

    const printIsCurrent =
      paintedPrint?.sections === sections &&
      paintedPrint.assets === assets &&
      paintedPrint.overlayKey === overlay.key &&
      paintedPrint.resourcesVersion === resourcesVersion;
    if (!printIsCurrent) {
      renderPrintAtlas(print.ctx, print.size, {
        zones,
        sections,
        designSizes,
        images: createImageLookup(assets),
        shading,
        highlights: overlay.highlights,
        selectedLayer: overlay.selectedLayer,
      });
      print.texture.needsUpdate = true;
      paintedPrint = { sections, assets, overlayKey: overlay.key, resourcesVersion };
      painted = true;
    }

    const backgrounds = backgroundsKey(zones, sections);
    if (lining && backgrounds !== paintedBackgrounds) {
      renderLiningAtlas(lining.ctx, lining.size, zones, sections);
      lining.texture.needsUpdate = true;
      paintedBackgrounds = backgrounds;
      painted = true;
    }

    if (painted) onPaint();
  }

  function schedule(): void {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  const stopStore = store.subscribe(schedule);
  const stopResources = onRenderResourcesChanged(() => {
    resourcesVersion += 1;
    schedule();
  });
  paint();

  return {
    paintNow() {
      cancelAnimationFrame(frame);
      paint();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      stopStore();
      stopResources();
    },
  };
}
