import { createConfiguration } from '@/core/configuration/createConfiguration';
import { parseConfiguration } from '@/core/configuration/schema';
import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import { loadDraft } from '@/core/store/draftPersistence';
import { createId } from '@/lib/ids';
import { api } from '@/services/api';

/**
 * Decides which configuration the configurator opens with:
 *
 *   1. `?design=<id>`  a saved/shared design, loaded from the configuration API;
 *   2. the local draft  the customer's unsaved work from a previous visit;
 *   3. a new configuration with the product's starter design.
 */
export interface InitialConfiguration {
  configuration: Configuration;
  source: 'shared' | 'draft' | 'new';
  /** Message for the customer (e.g. a shared link that could not be opened). */
  notice?: string;
}

export async function resolveInitialConfiguration(
  product: ProductDefinition,
  params: URLSearchParams,
): Promise<InitialConfiguration> {
  let notice: string | undefined;

  const designId = params.get('design');
  if (designId) {
    try {
      const response = await api.configurations.load(designId);
      const saved = parseConfiguration(response.configuration, product);
      // Saved designs are immutable snapshots: edits continue on a fresh working copy.
      return { configuration: { ...saved, id: createId('cfg') }, source: 'shared' };
    } catch {
      notice = 'That design link could not be opened, so your last draft was loaded instead.';
    }
  }

  const draft = await loadDraft(product);
  if (draft) return { configuration: draft, source: 'draft', notice };
  return { configuration: createConfiguration(product), source: 'new', notice };
}

/** Removes `?design=` once loaded, so a reload keeps the customer's edits (the draft). */
export function forgetDesignParam(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('design')) return;
  url.searchParams.delete('design');
  window.history.replaceState(window.history.state, '', url);
}
