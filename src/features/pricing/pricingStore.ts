import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Quote } from '@/services/api/contracts';

/**
 * Server state of the current price quote, shared by every price display (options
 * panel hints, sticky price bar, review step, cart). Written only by usePricingSync().
 */
export type PricingStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface PricingState {
  /** Last successful quote – kept on screen while a newer one loads. */
  quote: Quote | null;
  status: PricingStatus;
  error: string | null;
  /** Request key the current `quote` answers; differs from the live key while stale. */
  quoteKey: string | null;
  /** Bumped by retry() to force a new request. */
  retryNonce: number;
}

export const pricingStore = createStore<PricingState>(() => ({
  quote: null,
  status: 'idle',
  error: null,
  quoteKey: null,
  retryNonce: 0,
}));

export function usePricing<T>(selector: (state: PricingState) => T): T {
  return useStore(pricingStore, selector);
}

export function retryPricing(): void {
  pricingStore.setState((state) => ({ retryNonce: state.retryNonce + 1, error: null }));
}
