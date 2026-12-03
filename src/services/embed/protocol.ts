import { z } from 'zod';
import { AddToCartRequestSchema, ShopifyAjaxAddPayloadSchema } from '@/services/commerce/types';

/**
 * postMessage protocol between the configurator (inside an iframe) and the host page
 * (public/embed.js on the Shopify storefront). Versioned and validated on both sides;
 * messages are only accepted from / sent to the expected origin.
 */
export const EMBED_PROTOCOL = 'canopy-configurator/1';

const envelope = { protocol: z.literal(EMBED_PROTOCOL) };

/** iframe → host */
export const ConfiguratorMessageSchema = z.discriminatedUnion('type', [
  z.object({ ...envelope, type: z.literal('ready'), payload: z.object({ productId: z.string() }) }),
  z.object({
    ...envelope,
    type: z.literal('resize'),
    payload: z.object({ height: z.number().nonnegative() }),
  }),
  z.object({
    ...envelope,
    type: z.literal('price-changed'),
    payload: z.object({ quoteId: z.string(), total: z.number().int(), currency: z.string() }),
  }),
  z.object({
    ...envelope,
    type: z.literal('add-to-cart'),
    payload: z.object({
      requestId: z.string(),
      request: AddToCartRequestSchema,
      /** Ready-to-send body for Shopify's POST /cart/add.js. */
      shopify: ShopifyAjaxAddPayloadSchema,
    }),
  }),
]);
export type ConfiguratorMessage = z.infer<typeof ConfiguratorMessageSchema>;

/** host → iframe */
export const HostMessageSchema = z.discriminatedUnion('type', [
  z.object({
    ...envelope,
    type: z.literal('init'),
    payload: z.object({ locale: z.string().optional(), currency: z.string().optional() }),
  }),
  z.object({
    ...envelope,
    type: z.literal('cart-result'),
    payload: z.object({
      requestId: z.string(),
      ok: z.boolean(),
      message: z.string(),
      cartUrl: z.string().optional(),
      itemCount: z.number().int().optional(),
    }),
  }),
]);
export type HostMessage = z.infer<typeof HostMessageSchema>;

/** Distributes Omit over a union (so each message variant keeps its own payload type). */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type OutgoingMessage = DistributiveOmit<ConfiguratorMessage, 'protocol'>;
