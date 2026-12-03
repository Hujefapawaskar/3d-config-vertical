/*
 * Custom Canopy Tent configurator: storefront embed snippet.
 * Plain ES2018, no build step, no dependencies.
 *
 * Usage (e.g. a "Custom Liquid" block in the Shopify product template):
 *
 *   <div data-canopy-configurator data-product="canopy-tent"></div>
 *   <script src="https://<configurator-host>/embed.js" async></script>
 *
 * Container attributes (all optional):
 *   data-product     product to configure (default "canopy-tent")
 *   data-src         configurator URL (default: the origin serving this script + "/")
 *   data-height      height in px until the configurator reports its own (default 760)
 *   data-title       accessible name of the iframe
 *   data-after-add   what happens after a successful add to cart:
 *                      "redirect"  open the cart page (default)
 *                      "event"     stay; the theme listens to canopy-configurator:added
 *                                  (e.g. to open its cart drawer)
 *                      "none"      stay on the page
 *   data-demo-cart   "true" answers /cart/add.js in the page, like Shopify would (demo pages
 *                    without a store; after-add then defaults to "event")
 *
 * Events dispatched on the container (they bubble):
 *   canopy-configurator:ready   detail { productId }
 *   canopy-configurator:price   detail { quoteId, total, currency } (total in cents)
 *   canopy-configurator:added   detail { requestId, request, shopify, response }: the
 *                               configurator's cart request, the /cart/add.js body that was
 *                               posted and the cart's answer
 *
 * Security: a message is handled only when it comes from a configurator iframe's own window
 * AND origin and speaks the expected protocol; answers go to that origin only. The cart
 * request is checked and sent to this shop's own /cart/add.js, within the customer's session.
 */
(function () {
  'use strict';

  if (window.CanopyConfigurator) return; // the snippet was included twice

  const PROTOCOL = 'canopy-configurator/1';
  const DEFAULT_PRODUCT = 'canopy-tent';
  const DEFAULT_HEIGHT = 760;
  const MIN_HEIGHT = 320;
  const MAX_HEIGHT = 8000;
  /** Lets the customer see "Added to cart" in the configurator before the cart page opens. */
  const REDIRECT_DELAY_MS = 800;
  const DEMO_LATENCY_MS = 350;
  const ADDED_MESSAGE = 'Added to your cart';
  const INVALID_MESSAGE = 'This item could not be added to the cart.';
  const NETWORK_MESSAGE = 'We could not reach the cart. Please check your connection and try again.';

  // `currentScript` is only set while this file first runs: remember where it came from.
  const scriptUrl = (document.currentScript && document.currentScript.src) || window.location.href;

  /** Mounted configurators. One window listener routes each message to its own iframe. */
  const instances = [];

  // ---------------------------------------------------------------------------------------
  // Storefront
  // ---------------------------------------------------------------------------------------

  /** Storefront root: "/" or a locale root such as "/fr/" (set by every Shopify theme). */
  function shopRoot() {
    const routes = window.Shopify && window.Shopify.routes;
    const root = routes && typeof routes.root === 'string' && routes.root ? routes.root : '/';
    return root.endsWith('/') ? root : root + '/';
  }

  function shopCurrency() {
    const currency = window.Shopify && window.Shopify.currency;
    return currency && typeof currency.active === 'string' ? currency.active : undefined;
  }

  function clampHeight(height) {
    return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.ceil(height)));
  }

  // ---------------------------------------------------------------------------------------
  // Cart: the shop's Ajax Cart API, or an in-page stand-in that answers the same way
  // ---------------------------------------------------------------------------------------

  /** The shape Shopify accepts: { items: [{ id, quantity, properties: { [key]: string } }] }. */
  function isValidCartBody(body) {
    return Boolean(body) && Array.isArray(body.items) && body.items.length > 0 && body.items.every(isValidItem);
  }

  function isValidItem(item) {
    const properties = item && item.properties;
    return (
      Number.isInteger(item && item.id) &&
      item.id > 0 &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0 &&
      Boolean(properties) &&
      typeof properties === 'object' &&
      Object.keys(properties).every((key) => typeof properties[key] === 'string')
    );
  }

  /** Shopify answers 422 { status, message, description } with a description shoppers can read. */
  function cartErrorMessage(status, body) {
    if (status === 429) return 'The store is busy right now. Please try again in a moment.';
    if (status === 404) return 'This product is not available in the store right now.';
    if (status === 422 && body && typeof body.description === 'string' && body.description) {
      return body.description;
    }
    return 'The store could not add this to your cart. Please try again.';
  }

  /** Same-origin calls, so the lines land in the customer's own cart session. */
  const shopifyCart = {
    async add(body) {
      const response = await fetch(shopRoot() + 'cart/add.js', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    /** Best effort: the add already succeeded, the count only refreshes cart badges. */
    async itemCount() {
      try {
        const response = await fetch(shopRoot() + 'cart.js', {
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        });
        const cart = await response.json();
        return Number.isInteger(cart.item_count) ? cart.item_count : undefined;
      } catch (error) {
        return undefined;
      }
    },
    pageUrl() {
      return new URL(shopRoot() + 'cart', window.location.href).href;
    },
  };

  /** data-demo-cart="true": a page-wide stand-in for /cart/add.js on pages without a store. */
  const demoCart = {
    count: 0,
    add(body) {
      return new Promise((resolve) => {
        setTimeout(() => {
          demoCart.count += body.items.reduce((count, item) => count + item.quantity, 0);
          // Shopify answers with the added line items; each gets a line key.
          const stamp = Date.now().toString(36);
          const items = body.items.map((item, index) => ({ ...item, variant_id: item.id, key: `${item.id}:${stamp}${index}` }));
          resolve({ status: 200, body: { items } });
        }, DEMO_LATENCY_MS);
      });
    },
    itemCount() {
      return Promise.resolve(demoCart.count);
    },
    pageUrl() {
      return undefined; // there is no cart page without a store
    },
  };

  async function addToCart(cart, body) {
    if (!isValidCartBody(body)) return { ok: false, message: INVALID_MESSAGE };
    try {
      const answer = await cart.add(body);
      if (answer.status < 200 || answer.status >= 300) {
        return { ok: false, message: cartErrorMessage(answer.status, answer.body) };
      }
      const items = answer.body && answer.body.items;
      return { ok: true, message: ADDED_MESSAGE, cartUrl: cart.pageUrl(), itemCount: await cart.itemCount(), items };
    } catch (error) {
      return { ok: false, message: NETWORK_MESSAGE };
    }
  }

  // ---------------------------------------------------------------------------------------
  // Configurators
  // ---------------------------------------------------------------------------------------

  function configuratorUrl(container) {
    const url = new URL(container.getAttribute('data-src') || '/', scriptUrl);
    url.searchParams.set('embed', '1');
    url.searchParams.set('product', container.getAttribute('data-product') || DEFAULT_PRODUCT);
    url.searchParams.set('parentOrigin', window.location.origin);
    return url;
  }

  function createFrame(container, src) {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('loading', 'lazy'); // before src, so the browser may defer the load
    iframe.setAttribute('allow', 'clipboard-write');
    iframe.title = container.getAttribute('data-title') || 'Custom Canopy Tent configurator';
    iframe.style.cssText = 'display:block;width:100%;border:0';
    iframe.style.height = clampHeight(Number(container.getAttribute('data-height')) || DEFAULT_HEIGHT) + 'px';
    iframe.src = src.href;
    container.appendChild(iframe);
    return iframe;
  }

  function mount(container) {
    if (container.hasAttribute('data-canopy-mounted')) return;
    container.setAttribute('data-canopy-mounted', '');
    const src = configuratorUrl(container);
    const demo = container.getAttribute('data-demo-cart') === 'true';
    instances.push({
      container,
      origin: src.origin,
      iframe: createFrame(container, src),
      cart: demo ? demoCart : shopifyCart,
      afterAdd: container.getAttribute('data-after-add') || (demo ? 'event' : 'redirect'),
    });
  }

  function mountAll(root) {
    (root || document).querySelectorAll('[data-canopy-configurator]').forEach((container) => mount(container));
  }

  /** Forgets configurators inside a section the theme editor removed. */
  function unmountWithin(root) {
    for (let index = instances.length - 1; index >= 0; index -= 1) {
      if (root.contains(instances[index].container)) instances.splice(index, 1);
    }
  }

  function post(instance, type, payload) {
    const target = instance.iframe.contentWindow;
    if (target) target.postMessage({ protocol: PROTOCOL, type, payload }, instance.origin);
  }

  function emit(instance, name, detail) {
    instance.container.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  }

  async function handleAddToCart(instance, payload) {
    if (typeof payload.requestId !== 'string') return;
    const response = await addToCart(instance.cart, payload.shopify);
    post(instance, 'cart-result', {
      requestId: payload.requestId,
      ok: response.ok,
      message: response.message,
      cartUrl: response.cartUrl,
      itemCount: response.itemCount,
    });
    if (!response.ok) return;
    emit(instance, 'canopy-configurator:added', {
      requestId: payload.requestId,
      request: payload.request,
      shopify: payload.shopify,
      response,
    });
    if (instance.afterAdd === 'redirect' && response.cartUrl) {
      setTimeout(() => window.location.assign(response.cartUrl), REDIRECT_DELAY_MS);
    }
  }

  function handleMessage(instance, message) {
    switch (message.type) {
      case 'ready':
        post(instance, 'init', { locale: document.documentElement.lang || undefined, currency: shopCurrency() });
        emit(instance, 'canopy-configurator:ready', message.payload);
        break;
      case 'resize':
        if (Number.isFinite(message.payload.height)) {
          instance.iframe.style.height = clampHeight(message.payload.height) + 'px';
        }
        break;
      case 'price-changed':
        emit(instance, 'canopy-configurator:price', message.payload);
        break;
      case 'add-to-cart':
        handleAddToCart(instance, message.payload);
        break;
      default:
        break; // messages of newer configurator versions are ignored
    }
  }

  window.addEventListener('message', (event) => {
    // A detached iframe has no contentWindow: never let a source-less message match it.
    if (!event.source) return;
    const instance = instances.find((candidate) => candidate.iframe.contentWindow === event.source);
    if (!instance || event.origin !== instance.origin) return;
    const message = event.data;
    if (!message || message.protocol !== PROTOCOL || !message.payload || typeof message.payload !== 'object') {
      return;
    }
    handleMessage(instance, message);
  });

  /** For themes that render sections after load: CanopyConfigurator.mount(element). */
  window.CanopyConfigurator = { mount, mountAll };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountAll());
  else mountAll();

  // Shopify's theme editor re-renders sections without reloading the page.
  document.addEventListener('shopify:section:load', (event) => mountAll(event.target));
  document.addEventListener('shopify:section:unload', (event) => unmountWithin(event.target));
})();
