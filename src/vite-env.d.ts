/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (default) serves the API in the browser; "live" calls VITE_API_BASE_URL. */
  readonly VITE_API_MODE?: 'mock' | 'live';
  /** Base URL of the pricing/configuration API (default "/api"). */
  readonly VITE_API_BASE_URL?: string;
  /** Comma-separated origins allowed to embed the configurator and receive its messages. */
  readonly VITE_ALLOWED_PARENT_ORIGINS?: string;
  /**
   * Where "Add to cart" goes when NOT embedded: "mock" (demo cart drawer, default) or
   * "shopify" (configurator served on the shop's own domain → POST /cart/add.js).
   * Inside an iframe the host page always handles the cart (embed.js).
   */
  readonly VITE_COMMERCE_MODE?: 'mock' | 'shopify';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  /** Development builds only: the configurator store, for debugging and automated browser checks. */
  __configuratorStore?: import('@/core/store/configuratorStore').ConfiguratorStore;
}
