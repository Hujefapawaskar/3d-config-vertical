import { useCallback, useMemo } from 'react';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { useCheckoutStatus, type CheckoutStatus } from '@/features/checkout/checkoutStore';
import { runCheckout } from '@/features/checkout/runCheckout';
import { resolveCommerceAdapter } from '@/services/commerce/adapters';

export interface UseCheckoutResult {
  status: CheckoutStatus;
  /**
   * Quote → saved design → production PDF → cart, for the design as it is at call time.
   * Ignored while a run is in progress.
   */
  checkout: () => Promise<void>;
  /** Where the order goes, e.g. "Shopify cart" or "Demo cart". */
  adapterLabel: string;
}

export function useCheckout(): UseCheckoutResult {
  const store = useConfiguratorStoreApi();
  const status = useCheckoutStatus();
  const checkout = useCallback(() => runCheckout(store), [store]);
  return useMemo(
    () => ({ status, checkout, adapterLabel: resolveCommerceAdapter().label }),
    [status, checkout],
  );
}
