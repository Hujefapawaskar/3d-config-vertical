import { z } from 'zod';

/**
 * Commerce boundary. The configurator produces an AddToCartRequest; a CommerceAdapter
 * delivers it to a cart:
 *
 *  - ShopifyAjaxAdapter   configurator served on the shop's own domain → POST /cart/add.js
 *  - EmbedBridgeAdapter   configurator inside an iframe → asks the host page (embed.js) to add
 *  - MockCartAdapter      standalone demo → in-memory cart with a drawer
 */

export const CartLineItemSchema = z.object({
  /** Shopify ProductVariant GID. */
  variantId: z.string(),
  quantity: z.number().int().min(1),
  /** Line item properties. Keys starting with "_" are hidden from the customer by Shopify themes. */
  properties: z.record(z.string(), z.string()),
  /** Display only (cart previews). Shopify takes titles and prices from the variant itself. */
  title: z.string().optional(),
  unitAmount: z.number().int().optional(),
});
export type CartLineItem = z.infer<typeof CartLineItemSchema>;

export const AddToCartRequestSchema = z.object({
  configurationId: z.string(),
  quoteId: z.string(),
  currency: z.string(),
  /** Quoted total in cents (informational – Shopify recomputes from variant prices). */
  total: z.number().int(),
  lines: z.array(CartLineItemSchema).min(1),
});
export type AddToCartRequest = z.infer<typeof AddToCartRequestSchema>;

/** Body of Shopify's Ajax Cart API `POST /cart/add.js`. */
export const ShopifyAjaxAddPayloadSchema = z.object({
  items: z.array(
    z.object({
      id: z.number().int(),
      quantity: z.number().int().min(1),
      properties: z.record(z.string(), z.string()),
    }),
  ),
});
export type ShopifyAjaxAddPayload = z.infer<typeof ShopifyAjaxAddPayloadSchema>;

export interface CartResult {
  ok: boolean;
  message: string;
  /** Where to send the customer next (e.g. "/cart"). */
  cartUrl?: string;
  itemCount?: number;
}

export interface CommerceAdapter {
  readonly id: 'shopify-ajax' | 'embed-bridge' | 'mock';
  /** Human label for the UI, e.g. "Shopify cart". */
  readonly label: string;
  addToCart(request: AddToCartRequest): Promise<CartResult>;
}
