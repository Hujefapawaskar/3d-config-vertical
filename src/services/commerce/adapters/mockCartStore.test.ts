import { describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import {
  appendAdd,
  cartItemCount,
  cartSubtotal,
  createCartAdd,
  createMockCartStore,
  removeLine,
  type MockCartState,
} from '@/services/commerce/adapters/mockCartStore';
import { toShopifyAjaxPayload } from '@/services/commerce/cartPayload';
import type { AddToCartRequest } from '@/services/commerce/types';

const reference = { _configuration_id: 'cfg_1', _quote_id: 'qte_1' };

const request: AddToCartRequest = {
  configurationId: 'cfg_1',
  quoteId: 'qte_1',
  currency: 'USD',
  total: 86800,
  lines: [
    {
      variantId: 'gid://shopify/ProductVariant/301',
      quantity: 1,
      title: '8×8 ft tent',
      unitAmount: 69900,
      properties: { 'Tent size': '8 × 8 ft', ...reference },
    },
    {
      variantId: 'gid://shopify/ProductVariant/999',
      quantity: 120,
      title: 'Custom print fee',
      unitAmount: 100,
      properties: { ...reference, _line_role: 'customization-fee' },
    },
    {
      variantId: 'gid://shopify/ProductVariant/902',
      quantity: 1,
      title: 'Sandbag weights',
      unitAmount: 4900,
      properties: { ...reference, _line_role: 'addon' },
    },
  ],
};

function cartWithOneAdd(): MockCartState {
  return appendAdd({ adds: [] }, createCartAdd(request, toShopifyAjaxPayload(request), new Date(0)));
}

function memoryStorage(initial: Record<string, string> = {}): StateStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('demo cart state', () => {
  it('keeps each add with its lines, roles and the exact /cart/add.js body', () => {
    const [add] = cartWithOneAdd().adds;
    expect(add).toMatchObject({ configurationId: 'cfg_1', quoteId: 'qte_1', quotedTotal: 86800 });
    expect(add.addedAt).toBe('1970-01-01T00:00:00.000Z');
    expect(add.lines.map((line) => line.role)).toEqual(['product', 'customization-fee', 'addon']);
    expect(add.payload.items.map((item) => item.id)).toEqual([301, 999, 902]);
  });

  it('counts tents and accessories, not print-fee units, and sums every line', () => {
    const cart = cartWithOneAdd();
    expect(cartItemCount(cart)).toBe(2);
    expect(cartSubtotal(cart)).toBe(69900 + 12000 + 4900);
  });

  it('removes a tent together with its print fee, and the add once it is empty', () => {
    const cart = cartWithOneAdd();
    const [tent, , sandbags] = cart.adds[0].lines;

    const withoutTent = removeLine(cart, tent.key);
    expect(withoutTent.adds[0].lines.map((line) => line.role)).toEqual(['addon']);
    expect(removeLine(withoutTent, sandbags.key)).toEqual({ adds: [] });
  });

  it('keeps the print fee when only an accessory is removed', () => {
    const cart = cartWithOneAdd();
    const sandbags = cart.adds[0].lines[2];
    expect(removeLine(cart, sandbags.key).adds[0].lines.map((line) => line.role)).toEqual([
      'product',
      'customization-fee',
    ]);
  });
});

describe('createMockCartStore', () => {
  it('persists the cart and restores it in a new session of the tab', () => {
    const storage = memoryStorage();
    const first = createMockCartStore(() => storage);
    first.setState(cartWithOneAdd());

    const restored = createMockCartStore(() => storage);
    expect(restored.getState().adds).toHaveLength(1);
  });

  it('ignores stored data that is not a valid cart', () => {
    const storage = memoryStorage({
      'canopy-configurator:demo-cart': JSON.stringify({ state: { adds: [{ id: 42 }] }, version: 1 }),
    });
    expect(createMockCartStore(() => storage).getState()).toEqual({ adds: [] });
  });
});
