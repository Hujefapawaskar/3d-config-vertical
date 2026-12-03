import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

/**
 * Progress of the add-to-cart flow. It lives outside React so every Add to cart button on
 * the page (sidebar, sticky mobile bar, review step) shows the same run and none can start
 * a second one.
 */
export type CheckoutStatus = 'idle' | 'pricing' | 'saving' | 'documenting' | 'adding' | 'done' | 'error';

export const checkoutStore = createStore<{ status: CheckoutStatus }>(() => ({ status: 'idle' }));

/** True while a run is in progress or has just succeeded (a second click would add a duplicate). */
export function isCheckoutBusy(status: CheckoutStatus): boolean {
  return status !== 'idle' && status !== 'error';
}

export function useCheckoutStatus(): CheckoutStatus {
  return useStore(checkoutStore, (state) => state.status);
}
