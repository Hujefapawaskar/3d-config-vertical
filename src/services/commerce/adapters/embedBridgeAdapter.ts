import { createId } from '@/lib/ids';
import { toShopifyAjaxPayload } from '@/services/commerce/cartPayload';
import type { CartResult, CommerceAdapter } from '@/services/commerce/types';
import { getEmbedContext, onHostMessage, postToHost } from '@/services/embed/bridge';

/**
 * Cart adapter for the configurator embedded in a storefront iframe. The iframe cannot
 * reach the shop's cart session, so the request is handed to the host page (public/embed.js),
 * which posts it to the shop's /cart/add.js and answers with a `cart-result` carrying the
 * same request id.
 */

const DEFAULT_TIMEOUT_MS = 20_000;
const TIMEOUT_MESSAGE = "The store didn't confirm your cart in time. Please try again.";
const NOT_CONNECTED_MESSAGE = "We couldn't reach the store page. Please refresh the page and try again.";

/**
 * The host names its cart page, usually as a relative URL. Only links into the storefront
 * itself are followed – never another site or a script URL.
 */
function storefrontUrl(url: string | undefined): string | undefined {
  const { parentOrigin } = getEmbedContext();
  if (!url || !parentOrigin) return undefined;
  try {
    const resolved = new URL(url, parentOrigin);
    return resolved.origin === parentOrigin ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

export function createEmbedBridgeAdapter({ timeoutMs = DEFAULT_TIMEOUT_MS } = {}): CommerceAdapter {
  return {
    id: 'embed-bridge',
    label: 'Store cart',
    addToCart(request) {
      const requestId = createId('atc');
      const shopify = toShopifyAjaxPayload(request);

      return new Promise<CartResult>((resolve) => {
        // Every exit path (answer, timeout, no host) releases the listener and the timer.
        const settle = (result: CartResult) => {
          clearTimeout(timer);
          unsubscribe();
          resolve(result);
        };
        const timer = setTimeout(() => settle({ ok: false, message: TIMEOUT_MESSAGE }), timeoutMs);
        const unsubscribe = onHostMessage((message) => {
          if (message.type !== 'cart-result' || message.payload.requestId !== requestId) return;
          const { ok, message: text, cartUrl, itemCount } = message.payload;
          settle({ ok, message: text, cartUrl: storefrontUrl(cartUrl), itemCount });
        });
        if (!postToHost({ type: 'add-to-cart', payload: { requestId, request, shopify } })) {
          settle({ ok: false, message: NOT_CONNECTED_MESSAGE });
        }
      });
    },
  };
}
