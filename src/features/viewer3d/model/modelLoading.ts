import { useGLTF } from '@react-three/drei';
import { useEffect } from 'react';
import type { Group } from 'three';
import type { ModelDefinition, ProductDefinition } from '@/core/model/product';

/**
 * Loading of the product GLBs through drei's cache. The models use neither Draco nor
 * Meshopt, so both decoders stay off – nothing is ever fetched from a CDN.
 */
const USE_DRACO = false;
const USE_MESHOPT = false;

/** The model's shared, cached scene (read only); suspends while it downloads. */
export function useModelScene(model: ModelDefinition): Group {
  return useGLTF(model.url, USE_DRACO, USE_MESHOPT).scene;
}

/** Forgets a model download, e.g. a failed one before retrying. */
export function forgetModel(model: ModelDefinition): void {
  useGLTF.clear(model.url);
}

/** Runs `task` once the browser is idle (soon after, where idle callbacks are unsupported). */
function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(task, { timeout: 5000 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 2000);
  return () => window.clearTimeout(handle);
}

/**
 * Downloads the product's other models once the first one is on screen, while the browser
 * is idle, so switching size later is instant instead of showing the loading overlay.
 */
export function usePreloadModels(product: ProductDefinition, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    return whenIdle(() => {
      Object.values(product.models).forEach((model) => useGLTF.preload(model.url, USE_DRACO, USE_MESHOPT));
    });
  }, [product, enabled]);
}
