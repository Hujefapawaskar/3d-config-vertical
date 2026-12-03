/** Commerce adapters (contract: services/commerce/types.ts) and the demo cart behind the mock one. */
export { resolveCommerceAdapter } from '@/services/commerce/adapters/resolveCommerceAdapter';
export {
  createShopifyAjaxAdapter,
  describeShopifyError,
  shopifyRoot,
  type ShopifyAjaxAdapterOptions,
} from '@/services/commerce/adapters/shopifyAjaxAdapter';
export { createEmbedBridgeAdapter } from '@/services/commerce/adapters/embedBridgeAdapter';
export {
  createMockCartAdapter,
  type MockCartAdapterOptions,
} from '@/services/commerce/adapters/mockCartAdapter';
export {
  cartItemCount,
  cartSubtotal,
  createMockCartStore,
  mockCartStore,
  removeLine,
  type MockCartAdd,
  type MockCartLine,
  type MockCartState,
  type MockCartStore,
} from '@/services/commerce/adapters/mockCartStore';
