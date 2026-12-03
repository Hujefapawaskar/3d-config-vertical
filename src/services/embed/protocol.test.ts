import { describe, expect, it } from 'vitest';
import type { AddToCartRequest } from '@/services/commerce/types';
import { toShopifyAjaxPayload } from '@/services/commerce/cartPayload';
import { ConfiguratorMessageSchema, EMBED_PROTOCOL, HostMessageSchema } from '@/services/embed/protocol';

const cartRequest: AddToCartRequest = {
  configurationId: 'cfg_1',
  quoteId: 'qte_1',
  currency: 'USD',
  total: 69900,
  lines: [{ variantId: 'gid://shopify/ProductVariant/301', quantity: 1, properties: { _quote_id: 'qte_1' } }],
};

const message = (type: string, payload: unknown, protocol: string = EMBED_PROTOCOL) => ({
  protocol,
  type,
  payload,
});

describe('ConfiguratorMessageSchema (iframe → host)', () => {
  it.each([
    ['ready', { productId: 'canopy-tent' }],
    ['resize', { height: 1280 }],
    ['price-changed', { quoteId: 'qte_1', total: 69900, currency: 'USD' }],
    ['add-to-cart', { requestId: 'req_1', request: cartRequest, shopify: toShopifyAjaxPayload(cartRequest) }],
  ])('accepts a %s message', (type, payload) => {
    expect(ConfiguratorMessageSchema.safeParse(message(type, payload)).success).toBe(true);
  });

  it.each([
    ['another protocol version', message('ready', { productId: 'x' }, 'canopy-configurator/2')],
    ['a missing protocol', { type: 'ready', payload: { productId: 'x' } }],
    ['an unknown type', message('navigate', { url: 'https://evil.example' })],
    ['a negative height', message('resize', { height: -1 })],
    ['a fractional amount', message('price-changed', { quoteId: 'q', total: 699.5, currency: 'USD' })],
    [
      'an empty cart',
      message('add-to-cart', {
        requestId: 'r',
        request: { ...cartRequest, lines: [] },
        shopify: { items: [] },
      }),
    ],
    ['a host message', message('cart-result', { requestId: 'r', ok: true, message: 'Added' })],
  ])('rejects %s', (_case, input) => {
    expect(ConfiguratorMessageSchema.safeParse(input).success).toBe(false);
  });
});

describe('HostMessageSchema (host → iframe)', () => {
  it.each([
    ['init', { locale: 'fr-CA', currency: 'CAD' }],
    ['init', {}],
    [
      'cart-result',
      { requestId: 'req_1', ok: true, message: 'Added to your cart', cartUrl: '/cart', itemCount: 3 },
    ],
    ['cart-result', { requestId: 'req_1', ok: false, message: 'Sold out' }],
  ])('accepts a %s message', (type, payload) => {
    expect(HostMessageSchema.safeParse(message(type, payload)).success).toBe(true);
  });

  it.each([
    ['another protocol', message('init', {}, 'other-widget/1')],
    ['a result without request id', message('cart-result', { ok: true, message: 'Added' })],
    [
      'a fractional item count',
      message('cart-result', { requestId: 'r', ok: true, message: 'Added', itemCount: 1.5 }),
    ],
    ['an iframe message', message('ready', { productId: 'canopy-tent' })],
    ['a string', 'add-to-cart'],
  ])('rejects %s', (_case, input) => {
    expect(HostMessageSchema.safeParse(input).success).toBe(false);
  });
});
