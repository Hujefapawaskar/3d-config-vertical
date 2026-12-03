import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import { pricingStore, type PricingState } from '@/features/pricing/pricingStore';
import type { Quote } from '@/services/api/contracts';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';

/** How long a download waits for an in-flight quote before printing "price on request". */
const QUOTE_WAIT_MS = 6000;

/**
 * The quote for exactly this configuration. A quote for an earlier state is never used –
 * a production sheet must not show a stale price. While a newer quote is loading it is
 * awaited (briefly); without one the result is null ("price on request").
 */
export function quoteForConfiguration(
  product: ProductDefinition,
  configuration: Configuration,
  timeoutMs = QUOTE_WAIT_MS,
): Promise<Quote | null> {
  const key = pricingRequestKey(buildPricingRequest(product, configuration));
  const matching = (state: PricingState): Quote | null => (state.quoteKey === key ? state.quote : null);
  // 'idle' means no pricing sync is running, so nothing is coming.
  const settled = (state: PricingState): boolean =>
    matching(state) !== null || state.status === 'error' || state.status === 'idle';

  const current = pricingStore.getState();
  if (settled(current)) return Promise.resolve(matching(current));

  return new Promise((resolve) => {
    const finish = (): void => {
      clearTimeout(timer);
      unsubscribe();
      resolve(matching(pricingStore.getState()));
    };
    const timer = setTimeout(finish, timeoutMs);
    const unsubscribe = pricingStore.subscribe((state) => {
      if (settled(state)) finish();
    });
  });
}
