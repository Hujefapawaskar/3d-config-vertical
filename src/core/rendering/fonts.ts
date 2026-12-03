import type { TextLayer } from '@/core/model/configuration';
import { bumpRenderResources } from '@/core/rendering/resources';

/**
 * Web fonts are bundled with @fontsource (see src/styles/fonts.css), so text renders the
 * same online, offline and inside an iframe. Canvas text needs the font *loaded* before
 * drawing, otherwise the browser silently uses a fallback – hence ensureFontLoaded().
 */

export type FontSpec = Pick<TextLayer, 'fontFamily' | 'fontWeight' | 'italic'>;

export function cssFont(spec: FontSpec, sizePx: number): string {
  return `${spec.italic ? 'italic ' : ''}${spec.fontWeight} ${sizePx}px "${spec.fontFamily}"`;
}

const pending = new Map<string, Promise<void>>();

export function isFontReady(spec: FontSpec): boolean {
  return typeof document === 'undefined' || document.fonts.check(cssFont(spec, 32));
}

/** Loads a font face once; bumps the render version when it becomes available. */
export function ensureFontLoaded(spec: FontSpec): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const key = cssFont(spec, 32);
  let promise = pending.get(key);
  if (!promise) {
    const alreadyReady = document.fonts.check(key);
    promise = document.fonts
      .load(key)
      .then(() => {
        if (!alreadyReady) bumpRenderResources();
      })
      .catch(() => undefined);
    pending.set(key, promise);
  }
  return promise;
}

export function ensureFontsLoaded(specs: Iterable<FontSpec>): Promise<void> {
  return Promise.all([...specs].map(ensureFontLoaded)).then(() => undefined);
}
