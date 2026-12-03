import { describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { createMockCartAdapter } from '@/services/commerce/adapters/mockCartAdapter';
import { createMockCartStore } from '@/services/commerce/adapters/mockCartStore';
import type { AddToCartRequest } from '@/services/commerce/types';

const noStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function tentRequest(quantity: number): AddToCartRequest {
  return {
    configurationId: 'cfg_1',
    quoteId: 'qte_1',
    currency: 'USD',
    total: 69900,
    lines: [
      {
        variantId: 'gid://shopify/ProductVariant/301',
        quantity,
        title: 'Tent',
        unitAmount: 34950,
        properties: { _configuration_id: 'cfg_1' },
      },
    ],
  };
}

describe('mockCartAdapter', () => {
  it('adds the request to the demo cart and reports the item count', async () => {
    const store = createMockCartStore(() => noStorage);
    const adapter = createMockCartAdapter({ store, latencyMs: 0 });

    const result = await adapter.addToCart(tentRequest(2));

    expect(result).toEqual({ ok: true, message: 'Added to your cart', itemCount: 2 });
    expect(store.getState().adds[0].payload).toEqual({
      items: [{ id: 301, quantity: 2, properties: { _configuration_id: 'cfg_1' } }],
    });
  });

  it('refuses a body Shopify would refuse, leaving the cart untouched', async () => {
    const store = createMockCartStore(() => noStorage);
    const adapter = createMockCartAdapter({ store, latencyMs: 0 });

    const result = await adapter.addToCart(tentRequest(0));

    expect(result).toEqual({ ok: false, message: 'This item could not be added to the cart.' });
    expect(store.getState().adds).toEqual([]);
  });
});
