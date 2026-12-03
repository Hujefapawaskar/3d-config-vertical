/**
 * Checkout feature: the add-to-cart flow (fresh quote → saved design snapshot → production
 * PDF → commerce adapter) and its UI: the Add to cart button and, while the demo cart takes
 * the orders, a header cart button and the cart drawer.
 */
export { AddToCartButton, type AddToCartButtonProps } from '@/features/checkout/AddToCartButton';
export { CartDrawer } from '@/features/checkout/CartDrawer';
export { CartIndicator } from '@/features/checkout/CartIndicator';
export type { CheckoutStatus } from '@/features/checkout/checkoutStore';
export { useCheckout, type UseCheckoutResult } from '@/features/checkout/useCheckout';
