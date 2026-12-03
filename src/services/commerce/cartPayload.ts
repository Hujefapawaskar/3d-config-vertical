import { describeDesign, describeSelections } from '@/core/configuration/summary';
import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import type { Quote } from '@/services/api/contracts';
import type { AddToCartRequest, CartLineItem, ShopifyAjaxAddPayload } from '@/services/commerce/types';

/**
 * Builds the cart request from the server's quote. The quote decides WHICH variants and
 * quantities go to the cart (pricing stays server-side); the configurator only attaches
 * the configuration as line item properties so the order can be traced back to it.
 */
export interface CartLinks {
  /** Link that re-opens the saved design. */
  shareUrl?: string;
  /** Production PDF (see production-pdf feature). */
  productionPdfUrl?: string;
}

const centsToDecimal = (cents: number) => (cents / 100).toFixed(2);

export function buildAddToCartRequest(input: {
  product: ProductDefinition;
  configuration: Configuration;
  quote: Quote;
  links?: CartLinks;
}): AddToCartRequest {
  const { product, configuration, quote, links = {} } = input;
  const reference = { _configuration_id: configuration.id, _quote_id: quote.quoteId };

  const lines: CartLineItem[] = quote.cartLines.map((line) => {
    if (line.role === 'product') {
      const visible: Record<string, string> = Object.fromEntries(
        describeSelections(product, configuration)
          .filter((selection) => selection.groupId !== 'addons')
          .map((selection) => [selection.label, selection.value]),
      );
      visible.Design = describeDesign(product, configuration);
      if (links.shareUrl) visible['Design link'] = links.shareUrl;
      return {
        variantId: line.variantId,
        quantity: line.quantity,
        title: line.title,
        unitAmount: line.unitAmount,
        properties: {
          ...visible,
          ...reference,
          _quoted_unit_price: centsToDecimal(quote.unitPrice),
          ...(links.productionPdfUrl ? { _production_pdf: links.productionPdfUrl } : {}),
        },
      };
    }
    return {
      variantId: line.variantId,
      quantity: line.quantity,
      title: line.title,
      unitAmount: line.unitAmount,
      properties: { ...reference, _line_role: line.role },
    };
  });

  return {
    configurationId: configuration.id,
    quoteId: quote.quoteId,
    currency: quote.currency,
    total: quote.total,
    lines,
  };
}

/** "gid://shopify/ProductVariant/44100000000301" → 44100000000301 (the Ajax API wants numeric ids). */
export function variantNumericId(variantGid: string): number {
  const match = /(\d+)$/.exec(variantGid);
  if (!match) throw new Error(`Invalid Shopify variant id "${variantGid}"`);
  return Number(match[1]);
}

export function toShopifyAjaxPayload(request: AddToCartRequest): ShopifyAjaxAddPayload {
  return {
    items: request.lines.map((line) => ({
      id: variantNumericId(line.variantId),
      quantity: line.quantity,
      properties: line.properties,
    })),
  };
}
