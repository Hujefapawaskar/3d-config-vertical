import {
  appendAdd,
  cartItemCount,
  createCartAdd,
  mockCartStore,
  type MockCartStore,
} from '@/services/commerce/adapters/mockCartStore';
import { toShopifyAjaxPayload } from '@/services/commerce/cartPayload';
import { ShopifyAjaxAddPayloadSchema, type CommerceAdapter } from '@/services/commerce/types';

/**
 * Demo cart adapter: behaves like Shopify's /cart/add.js (payload validation, network
 * latency, item count) but keeps the lines in the tab's demo cart, which the checkout
 * feature shows in its cart drawer.
 */

const DEFAULT_LATENCY_MS = 450;

export interface MockCartAdapterOptions {
  store?: MockCartStore;
  latencyMs?: number;
}

export function createMockCartAdapter({
  store = mockCartStore,
  latencyMs = DEFAULT_LATENCY_MS,
}: MockCartAdapterOptions = {}): CommerceAdapter {
  return {
    id: 'mock',
    label: 'Demo cart',
    async addToCart(request) {
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
      const payload = ShopifyAjaxAddPayloadSchema.safeParse(toShopifyAjaxPayload(request));
      if (!payload.success) return { ok: false, message: 'This item could not be added to the cart.' };
      store.setState((state) => appendAdd(state, createCartAdd(request, payload.data)));
      return { ok: true, message: 'Added to your cart', itemCount: cartItemCount(store.getState()) };
    },
  };
}
