import type { ImageAsset } from '@/core/model/configuration';
import { bumpRenderResources } from '@/core/rendering/resources';
import type { ImageLookup } from '@/core/rendering/types';

/**
 * Decoded images for assets, shared by every renderer. Assets are immutable (a new
 * upload is a new asset id), so the id is a sufficient cache key.
 */

interface Entry {
  image: HTMLImageElement;
  ready: boolean;
  promise: Promise<HTMLImageElement>;
}

const entries = new Map<string, Entry>();

function startLoading(asset: Pick<ImageAsset, 'id' | 'src'>): Entry {
  const image = new Image();
  image.decoding = 'async';
  // Remote (CDN) images must be CORS-enabled or the canvas becomes tainted and the
  // 3D texture upload / PDF export would fail. data: and blob: URLs are same-origin.
  if (/^https?:/i.test(asset.src)) image.crossOrigin = 'anonymous';

  const entry: Entry = {
    image,
    ready: false,
    promise: new Promise<HTMLImageElement>((resolve, reject) => {
      image.onload = () => {
        entry.ready = true;
        bumpRenderResources();
        resolve(image);
      };
      image.onerror = () => reject(new Error(`Could not load image "${asset.id}"`));
    }),
  };
  image.src = asset.src;
  entries.set(asset.id, entry);
  return entry;
}

/** Loaded image for an asset, or undefined (loading starts on first request). */
export function getLoadedImage(asset: Pick<ImageAsset, 'id' | 'src'>): HTMLImageElement | undefined {
  const entry = entries.get(asset.id) ?? startLoading(asset);
  return entry.ready ? entry.image : undefined;
}

export function loadImage(asset: Pick<ImageAsset, 'id' | 'src'>): Promise<HTMLImageElement> {
  return (entries.get(asset.id) ?? startLoading(asset)).promise;
}

/** Resolves once every asset is decoded – call before exporting (PDF, print proofs). */
export async function preloadAssets(assets: Iterable<ImageAsset>): Promise<void> {
  await Promise.all([...assets].map((asset) => loadImage(asset).catch(() => undefined)));
}

/** Lookup function over a configuration's asset table, for the renderers. */
export function createImageLookup(assets: Record<string, ImageAsset>): ImageLookup {
  return (assetId) => {
    const asset = assets[assetId];
    return asset ? getLoadedImage(asset) : undefined;
  };
}
