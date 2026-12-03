import { z } from 'zod';

/**
 * API contracts between the configurator and its backend (pricing / CRM / storage).
 *
 * Every response is validated with these schemas at the boundary, so a backend change
 * surfaces as a clear ApiError instead of a broken UI. The mock server (services/
 * mock-server) implements exactly these contracts; a real backend only has to do the same.
 *
 * Money is always an integer amount of minor units (cents).
 */
const Money = z.number().int();

// ---------------------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------------------
export const PricingRequestSchema = z.object({
  productId: z.string().min(1),
  currency: z.string().length(3),
  quantity: z.number().int().min(1).max(999),
  /** Active option selections (inactive groups are omitted). */
  options: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  /** What is billable about the design – counts only, never artwork payloads. */
  sections: z.array(
    z.object({
      sectionId: z.string(),
      groupId: z.string(),
      images: z.number().int().min(0),
      texts: z.number().int().min(0),
    }),
  ),
});
export type PricingRequest = z.infer<typeof PricingRequestSchema>;

export const QuoteLineSchema = z.object({
  /** Stable machine code, e.g. "base", "option.production.rush", "artwork.roof", "discount.volume". */
  code: z.string(),
  kind: z.enum(['base', 'option', 'customization', 'addon', 'discount']),
  label: z.string(),
  /** Human explanation, e.g. "2 peaks × $30.00". */
  detail: z.string().optional(),
  /** Amount per tent. */
  unitAmount: Money,
  /** Number of tents (or units) the line applies to. */
  quantity: z.number().int(),
  amount: Money,
});
export type QuoteLine = z.infer<typeof QuoteLineSchema>;

/** How the backend wants a quote represented in the Shopify cart. */
export const CartLineSchema = z.object({
  role: z.enum(['product', 'customization-fee', 'addon']),
  /** Shopify ProductVariant GID, e.g. "gid://shopify/ProductVariant/44100000000123". */
  variantId: z.string(),
  quantity: z.number().int().min(1),
  title: z.string(),
  unitAmount: Money,
});
export type CartLine = z.infer<typeof CartLineSchema>;

export const QuoteSchema = z.object({
  quoteId: z.string(),
  productId: z.string(),
  currency: z.string(),
  quantity: z.number().int(),
  lines: z.array(QuoteLineSchema),
  /** One configured tent (variant + options + customization), before volume discount. */
  unitPrice: Money,
  subtotal: Money,
  /** Sum of discount lines (≤ 0). */
  discountTotal: Money,
  total: Money,
  /**
   * Per-tent price difference for choosing another option value (UI hints such as "+$40").
   * Single-select groups: delta versus the current selection. Multi-select groups: the
   * price of adding that value.
   */
  optionDeltas: z.record(z.string(), z.record(z.string(), Money)),
  /** Customization price list shown next to the design tools. */
  rateCard: z.array(z.object({ code: z.string(), label: z.string(), unitAmount: Money })),
  cartLines: z.array(CartLineSchema),
  expiresAt: z.string(),
});
export type Quote = z.infer<typeof QuoteSchema>;

// ---------------------------------------------------------------------------------------
// Saved configurations
// ---------------------------------------------------------------------------------------
export const SaveConfigurationResponseSchema = z.object({
  configurationId: z.string(),
  savedAt: z.string(),
  /** Link that re-opens the configurator with this design. */
  shareUrl: z.string(),
});
export type SaveConfigurationResponse = z.infer<typeof SaveConfigurationResponseSchema>;

export const LoadConfigurationResponseSchema = z.object({
  /** Validated by the caller with parseConfiguration() against the product. */
  configuration: z.unknown(),
  savedAt: z.string(),
});
export type LoadConfigurationResponse = z.infer<typeof LoadConfigurationResponseSchema>;

// ---------------------------------------------------------------------------------------
// Uploads & production documents
// ---------------------------------------------------------------------------------------
export const UploadResponseSchema = z.object({
  uploadId: z.string(),
  /** Where production can fetch the full-resolution original. */
  url: z.string(),
  byteSize: z.number().int().nonnegative(),
});
export type UploadResponse = z.infer<typeof UploadResponseSchema>;

export const ProductionDocumentResponseSchema = z.object({
  documentId: z.string(),
  configurationId: z.string(),
  /** URL stored on the cart line / order so production can open the PDF. */
  url: z.string(),
});
export type ProductionDocumentResponse = z.infer<typeof ProductionDocumentResponseSchema>;

// ---------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------
export const ApiErrorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});
