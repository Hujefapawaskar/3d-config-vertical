import { createEmbedBridgeAdapter } from '@/services/commerce/adapters/embedBridgeAdapter';
import { createMockCartAdapter } from '@/services/commerce/adapters/mockCartAdapter';
import { createShopifyAjaxAdapter } from '@/services/commerce/adapters/shopifyAjaxAdapter';
import type { CommerceAdapter } from '@/services/commerce/types';
import { getEmbedContext } from '@/services/embed/bridge';

let adapter: CommerceAdapter | undefined;

/**
 * The cart integration of this page, chosen once:
 *  - embedded with a known parent origin  → the host page adds to its cart (public/embed.js)
 *  - VITE_COMMERCE_MODE=shopify           → served on the shop's own domain: Ajax Cart API
 *  - otherwise                            → the demo cart
 */
export function resolveCommerceAdapter(): CommerceAdapter {
  adapter ??= createCommerceAdapter();
  return adapter;
}

function createCommerceAdapter(): CommerceAdapter {
  if (getEmbedContext().parentOrigin) return createEmbedBridgeAdapter();
  if (import.meta.env.VITE_COMMERCE_MODE === 'shopify') return createShopifyAjaxAdapter();
  return createMockCartAdapter();
}
