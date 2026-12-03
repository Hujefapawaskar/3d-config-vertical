import { z } from 'zod';
import { toShopifyAjaxPayload } from '@/services/commerce/cartPayload';
import type { CartResult, CommerceAdapter } from '@/services/commerce/types';

/**
 * Cart adapter for a configurator served on the shop's own domain (theme page or app
 * proxy): lines are added with Shopify's Ajax Cart API, so they land in the customer's own
 * cart session (same-origin cookies) exactly as if the theme's product form had added them.
 */

/** Error body of the Ajax API, e.g. 422 { status: 422, message: "Cart Error", description: "…" }. */
const ShopifyErrorSchema = z.object({ description: z.string().trim().min(1) });
const CartSummarySchema = z.object({ item_count: z.number().int().nonnegative() });

const ADDED_MESSAGE = 'Added to your cart';
const NETWORK_ERROR = 'We could not reach the store. Please check your connection and try again.';

/** Theme globals this adapter reads (`window.Shopify` is set by every Shopify theme). */
type ShopifyWindow = Window & { Shopify?: { routes?: { root?: unknown } } };

/** Storefront root: "/" or a locale root such as "/fr/" on translated storefronts. */
export function shopifyRoot(): string {
  const root = (window as ShopifyWindow).Shopify?.routes?.root;
  if (typeof root !== 'string' || !root) return '/';
  return root.endsWith('/') ? root : `${root}/`;
}

/** Shopify's 422 descriptions are written for shoppers ("All 2 … are in your cart."); others are not. */
export function describeShopifyError(status: number, body: unknown): string {
  if (status === 429) return 'The store is busy right now. Please try again in a moment.';
  if (status === 404) return 'This product is not available in the store right now.';
  const parsed = ShopifyErrorSchema.safeParse(body);
  if (status === 422 && parsed.success) return parsed.data.description;
  return 'The store could not add this to your cart. Please try again.';
}

export interface ShopifyAjaxAdapterOptions {
  /** Storefront root (default: `window.Shopify.routes.root`). */
  root?: string;
  fetch?: typeof fetch;
}

export function createShopifyAjaxAdapter({
  root = shopifyRoot(),
  fetch: fetchImpl = (input, init) => window.fetch(input, init),
}: ShopifyAjaxAdapterOptions = {}): CommerceAdapter {
  /** Best effort: the add already succeeded, the count only refreshes cart badges. */
  async function fetchItemCount(): Promise<number | undefined> {
    try {
      const response = await fetchImpl(`${root}cart.js`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      const parsed = CartSummarySchema.safeParse(await response.json());
      return parsed.success ? parsed.data.item_count : undefined;
    } catch {
      return undefined;
    }
  }

  return {
    id: 'shopify-ajax',
    label: 'Shopify cart',
    async addToCart(request): Promise<CartResult> {
      const body = JSON.stringify(toShopifyAjaxPayload(request));
      let response: Response;
      try {
        response = await fetchImpl(`${root}cart/add.js`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body,
        });
      } catch {
        return { ok: false, message: NETWORK_ERROR };
      }
      if (!response.ok) {
        const errorBody: unknown = await response.json().catch(() => null);
        return { ok: false, message: describeShopifyError(response.status, errorBody) };
      }
      return { ok: true, message: ADDED_MESSAGE, cartUrl: `${root}cart`, itemCount: await fetchItemCount() };
    },
  };
}
