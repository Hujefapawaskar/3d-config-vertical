import type { ProductDefinition } from '@/core/model/product';
import { canopyTent } from './canopy-tent/product';

/**
 * Product registry. The app picks a product from the URL (`?product=canopy-tent`), so one
 * deployment can serve several configurators, each embeddable on its own Shopify page.
 */
export const PRODUCTS: Record<string, ProductDefinition> = {
  [canopyTent.id]: canopyTent,
};

export const DEFAULT_PRODUCT_ID = canopyTent.id;

export function getProduct(id: string | null | undefined): ProductDefinition {
  return PRODUCTS[id ?? DEFAULT_PRODUCT_ID] ?? PRODUCTS[DEFAULT_PRODUCT_ID];
}
