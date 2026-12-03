import { useEffect, useMemo } from 'react';
import { useConfiguration, useProduct } from '@/core/store/hooks';
import { api } from '@/services/api';
import { ApiError, isAbortError } from '@/services/api/httpClient';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';
import { postToHost } from '@/services/embed/bridge';
import { pricingStore, usePricing } from '@/features/pricing/pricingStore';

const DEBOUNCE_MS = 250;

/**
 * Keeps the quote in sync with the configuration. Mount ONCE (in the app shell).
 *
 * - Only billable changes trigger a request: moving or recolouring an element changes the
 *   configuration but not the pricing request key, so no request is made.
 * - Requests are debounced and the previous in-flight request is aborted, so rapid
 *   changes (quantity stepper, toggling options) never race.
 */
export function usePricingSync(): void {
  const product = useProduct();
  const configuration = useConfiguration();
  const request = useMemo(() => buildPricingRequest(product, configuration), [product, configuration]);
  const key = pricingRequestKey(request);
  const retryNonce = usePricing((state) => state.retryNonce);

  useEffect(() => {
    // Back to a state we already have a quote for (e.g. undo): nothing to fetch.
    const current = pricingStore.getState();
    if (current.quote && current.quoteKey === key) {
      if (current.status !== 'ready') pricingStore.setState({ status: 'ready', error: null });
      return;
    }

    const controller = new AbortController();
    pricingStore.setState({ status: 'loading', error: null });
    const timer = setTimeout(async () => {
      try {
        // The key IS the serialized request, so the request always matches the key it answers.
        const quote = await api.pricing.quote(JSON.parse(key), { signal: controller.signal });
        pricingStore.setState({ quote, status: 'ready', quoteKey: key, error: null });
        postToHost({
          type: 'price-changed',
          payload: { quoteId: quote.quoteId, total: quote.total, currency: quote.currency },
        });
      } catch (error) {
        if (isAbortError(error)) return;
        pricingStore.setState({
          status: 'error',
          error: error instanceof ApiError ? error.message : 'Could not get a price. Please try again.',
        });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, retryNonce]);
}

/** True when the displayed quote matches the current configuration. */
export function useIsQuoteCurrent(): boolean {
  const product = useProduct();
  const configuration = useConfiguration();
  const key = useMemo(
    () => pricingRequestKey(buildPricingRequest(product, configuration)),
    [product, configuration],
  );
  return usePricing((state) => state.status === 'ready' && state.quoteKey === key);
}
