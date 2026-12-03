import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

/** The demo cart drawer: opened by the header cart button and after an add to cart. */
interface CartDrawerState {
  open: boolean;
  /**
   * Opened to confirm an add, so the newest entry is the one just added. The drawer says so
   * itself: the toast behind a modal dialog is neither visible nor announced.
   */
  justAdded: boolean;
}

const cartDrawerStore = createStore<CartDrawerState>(() => ({ open: false, justAdded: false }));

export function openCartDrawer(): void {
  cartDrawerStore.setState({ open: true, justAdded: false });
}

/** Opens the drawer on the design that was just added. */
export function showAddedToCart(): void {
  cartDrawerStore.setState({ open: true, justAdded: true });
}

export function closeCartDrawer(): void {
  cartDrawerStore.setState({ open: false });
}

export function useCartDrawer<T>(selector: (state: CartDrawerState) => T): T {
  return useStore(cartDrawerStore, selector);
}
