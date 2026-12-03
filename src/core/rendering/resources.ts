import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

/**
 * Asynchronous render resources (uploaded images, web fonts) finish loading after the
 * first frame. Whenever one becomes ready we bump this version; the 2D editor, the 3D
 * texture and thumbnails subscribe to it and redraw. Tiny, explicit, framework-agnostic.
 */
export const renderResources = createStore<{ version: number }>(() => ({ version: 0 }));

const listeners = new Set<() => void>();

export function bumpRenderResources(): void {
  renderResources.setState((state) => ({ version: state.version + 1 }));
  listeners.forEach((listener) => listener());
}

/** Imperative subscription for non-React consumers (e.g. measurement caches). */
export function onRenderResourcesChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: re-renders the caller whenever an image or font finishes loading. */
export function useRenderResourcesVersion(): number {
  return useStore(renderResources, (state) => state.version);
}
