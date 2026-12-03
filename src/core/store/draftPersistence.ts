import { del, get, set } from 'idb-keyval';
import { parseConfiguration } from '@/core/configuration/schema';
import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';

/**
 * Local draft autosave (IndexedDB – drafts embed images, too big for localStorage).
 * A reload restores the customer's work; "Save & share" (configuration API) is separate.
 */

const draftKey = (productId: string) => `canopy-configurator:draft:${productId}`;

export async function loadDraft(product: ProductDefinition): Promise<Configuration | null> {
  try {
    const raw = await get(draftKey(product.id));
    return raw ? parseConfiguration(raw, product) : null;
  } catch {
    // Corrupt or incompatible draft (e.g. after a schema change): start fresh.
    return null;
  }
}

export function clearDraft(productId: string): Promise<void> {
  return del(draftKey(productId)).catch(() => undefined);
}

/** Saves the configuration (debounced) whenever it changes. Returns an unsubscribe function. */
export function startDraftAutosave(store: ConfiguratorStore, delayMs = 800): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.configuration === previous.configuration) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const { configuration, product } = store.getState();
      void set(draftKey(product.id), configuration).catch(() => undefined);
    }, delayMs);
  });
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
