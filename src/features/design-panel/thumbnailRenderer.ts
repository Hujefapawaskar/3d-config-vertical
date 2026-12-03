import { resolveModel } from '@/core/configuration/options';
import { getSectionContext } from '@/core/configuration/sections';
import type { SectionDesign } from '@/core/model/configuration';
import type { ModelDefinition } from '@/core/model/product';
import { createImageLookup } from '@/core/rendering/imageCache';
import { onRenderResourcesChanged } from '@/core/rendering/resources';
import { renderSectionImage } from '@/core/rendering/sectionImage';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';

/** Beyond 3 device pixels per CSS pixel a thumbnail only costs memory. */
const MAX_PIXEL_RATIO = 3;
/** Upper bound of the raster width, whatever the caller and the screen ask for. */
const MAX_RASTER_PX = 2048;

/**
 * Keeps `canvas` showing one panel, rendered by the shared renderer (the same pixels as the
 * 2D editor, the 3D texture and the PDF). Runs outside React: it watches the store and
 * redraws on the next animation frame, only when the panel's design object, the active
 * model or a render resource (image, web font) changed. Returns the cleanup function.
 */
export function startSectionThumbnail(
  canvas: HTMLCanvasElement,
  store: ConfiguratorStore,
  sectionId: string,
  pixelWidth: number,
): () => void {
  let frame = 0;
  let drawnDesign: SectionDesign | undefined;
  let drawnModel: ModelDefinition | undefined;

  const draw = () => {
    frame = 0;
    const { product, configuration } = store.getState();
    const design = configuration.sections[sectionId];
    if (!design) return;
    const panel = getSectionContext(product, configuration.options, sectionId);
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const image = renderSectionImage(design, panel, createImageLookup(configuration.assets), {
      pixelWidth: Math.min(Math.round(pixelWidth * ratio), MAX_RASTER_PX),
    });
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')?.drawImage(image, 0, 0);
    // Release the scratch canvas's pixels now rather than at the next garbage collection.
    image.width = 0;
    image.height = 0;
    drawnDesign = design;
    drawnModel = panel.model;
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  draw();
  const stopWatchingStore = store.subscribe((state, previous) => {
    const { configuration, product } = state;
    if (configuration.sections[sectionId] !== drawnDesign) {
      schedule();
    } else if (
      configuration.options !== previous.configuration.options &&
      resolveModel(product, configuration.options) !== drawnModel
    ) {
      schedule();
    }
  });
  const stopWatchingResources = onRenderResourcesChanged(schedule);

  return () => {
    cancelAnimationFrame(frame);
    stopWatchingStore();
    stopWatchingResources();
  };
}
