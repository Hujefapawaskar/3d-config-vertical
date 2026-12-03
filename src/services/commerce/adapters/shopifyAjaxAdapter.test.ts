import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createShopifyAjaxAdapter,
  describeShopifyError,
  shopifyRoot,
} from '@/services/commerce/adapters/shopifyAjaxAdapter';
import type { AddToCartRequest } from '@/services/commerce/types';

const request: AddToCartRequest = {
  configurationId: 'cfg_1',
  quoteId: 'qte_1',
  currency: 'USD',
  total: 77900,
  lines: [
    {
      variantId: 'gid://shopify/ProductVariant/44100000000301',
      quantity: 1,
      title: '8×8 ft tent',
      unitAmount: 69900,
      properties: { 'Tent size': '8 × 8 ft', _configuration_id: 'cfg_1' },
    },
  ],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** A fetch that answers /cart/add.js and /cart.js like a storefront would. */
function storefront(addResponse: () => Response, cartResponse = () => json({ item_count: 3 })) {
  return vi.fn<typeof fetch>(async (input) =>
    String(input).endsWith('cart.js') ? cartResponse() : addResponse(),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('shopifyAjaxAdapter', () => {
  it('posts the Ajax Cart payload in the shopper session and reports the cart', async () => {
    const shopFetch = storefront(() => json({ items: [] }));
    const result = await createShopifyAjaxAdapter({ root: '/fr/', fetch: shopFetch }).addToCart(request);

    expect(result).toEqual({ ok: true, message: 'Added to your cart', cartUrl: '/fr/cart', itemCount: 3 });
    const [url, init] = shopFetch.mock.calls[0];
    expect(url).toBe('/fr/cart/add.js');
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin' });
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json', Accept: 'application/json' });
    expect(JSON.parse(String(init?.body))).toEqual({
      items: [{ id: 44100000000301, quantity: 1, properties: request.lines[0].properties }],
    });
  });

  it('still succeeds when the item count cannot be read', async () => {
    const shopFetch = storefront(
      () => json({ items: [] }),
      () => {
        throw new TypeError('offline');
      },
    );
    const result = await createShopifyAjaxAdapter({ root: '/', fetch: shopFetch }).addToCart(request);
    expect(result).toMatchObject({ ok: true, cartUrl: '/cart', itemCount: undefined });
  });

  it("passes Shopify's shopper-facing 422 description on", async () => {
    const shopFetch = storefront(() =>
      json({ status: 422, message: 'Cart Error', description: 'All 1 Custom tent are in your cart.' }, 422),
    );
    const result = await createShopifyAjaxAdapter({ root: '/', fetch: shopFetch }).addToCart(request);
    expect(result).toEqual({ ok: false, message: 'All 1 Custom tent are in your cart.' });
    expect(shopFetch).toHaveBeenCalledTimes(1);
  });

  it('turns network failures into a friendly message', async () => {
    const shopFetch = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await createShopifyAjaxAdapter({ root: '/', fetch: shopFetch }).addToCart(request);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/could not reach the store/);
  });
});

describe('describeShopifyError', () => {
  it('never shows technical error bodies', () => {
    expect(describeShopifyError(429, null)).toMatch(/busy/);
    expect(describeShopifyError(404, null)).toMatch(/not available/);
    expect(describeShopifyError(422, { description: '  ' })).toMatch(/could not add this/);
    expect(describeShopifyError(500, { description: 'Internal Server Error' })).toMatch(/could not add this/);
  });
});

describe('shopifyRoot', () => {
  it("follows the theme's locale root and defaults to /", () => {
    vi.stubGlobal('window', { Shopify: { routes: { root: '/fr' } } });
    expect(shopifyRoot()).toBe('/fr/');
    vi.stubGlobal('window', {});
    expect(shopifyRoot()).toBe('/');
  });
});
