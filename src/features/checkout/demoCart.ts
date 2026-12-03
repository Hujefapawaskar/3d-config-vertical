import { useStore } from 'zustand';
import {
  mockCartStore,
  removeLine,
  resolveCommerceAdapter,
  type MockCartState,
} from '@/services/commerce/adapters';

/** The in-app cart UI (drawer, header button) only exists while the demo cart takes the orders. */
export function isDemoCartActive(): boolean {
  return resolveCommerceAdapter().id === 'mock';
}

export function useDemoCart<T>(selector: (state: MockCartState) => T): T {
  return useStore(mockCartStore, selector);
}

export function removeDemoCartLine(lineKey: string): void {
  mockCartStore.setState((state) => removeLine(state, lineKey));
}
