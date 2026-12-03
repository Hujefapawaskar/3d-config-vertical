import { activeSelections } from '@/core/configuration/options';
import { designStats } from '@/core/configuration/summary';
import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import type { PricingRequest } from '@/services/api/contracts';

/**
 * Maps a configuration to the pricing API request. The client sends WHAT was chosen,
 * never a price: the backend owns every amount, rule and discount.
 */
export function buildPricingRequest(
  product: ProductDefinition,
  configuration: Configuration,
): PricingRequest {
  const stats = designStats(product, configuration);
  const options: PricingRequest['options'] = {};
  for (const { group, values } of activeSelections(product, configuration.options)) {
    options[group.id] = group.selection === 'multi' ? values.map((value) => value.id) : (values[0]?.id ?? '');
  }
  return {
    productId: product.id,
    currency: product.currency,
    quantity: configuration.quantity,
    options,
    sections: product.sections.map((section) => ({
      sectionId: section.id,
      groupId: section.groupId,
      images: stats.perSection[section.id]?.images ?? 0,
      texts: stats.perSection[section.id]?.texts ?? 0,
    })),
  };
}

/** Stable key for a request – identical keys never trigger a new quote. */
export function pricingRequestKey(request: PricingRequest): string {
  return JSON.stringify(request);
}
