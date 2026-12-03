import { z } from 'zod';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';
import { createId } from '@/lib/ids';
import {
  ShopifyAjaxAddPayloadSchema,
  type AddToCartRequest,
  type ShopifyAjaxAddPayload,
} from '@/services/commerce/types';

/**
 * The demo cart behind the mock commerce adapter: what the Shopify cart would hold, kept for
 * the browser tab (sessionStorage). Each add also keeps the exact /cart/add.js body a
 * storefront would have sent, so the integration can be inspected without a store.
 */

const LineRoleSchema = z.enum(['product', 'customization-fee', 'addon']);

const MockCartLineSchema = z.object({
  /** Unique line key (Shopify's line item `key`). */
  key: z.string(),
  role: LineRoleSchema,
  variantId: z.string(),
  quantity: z.number().int().min(1),
  title: z.string(),
  /** Price of one unit, in cents. */
  unitAmount: z.number().int(),
  properties: z.record(z.string(), z.string()),
});

/** One add = one configured product with its print-fee and add-on lines. */
const MockCartAddSchema = z.object({
  id: z.string(),
  configurationId: z.string(),
  quoteId: z.string(),
  currency: z.string(),
  /** Quoted total of this add in cents (volume discounts included). */
  quotedTotal: z.number().int(),
  /** When the lines were added (ISO date). */
  addedAt: z.string(),
  payload: ShopifyAjaxAddPayloadSchema,
  /** Lines of this add still in the cart. */
  lines: z.array(MockCartLineSchema).min(1),
});

const MockCartSchema = z.object({ adds: z.array(MockCartAddSchema) });

export type MockCartLine = z.infer<typeof MockCartLineSchema>;
export type MockCartAdd = z.infer<typeof MockCartAddSchema>;
export type MockCartState = z.infer<typeof MockCartSchema>;

const STORAGE_KEY = 'canopy-configurator:demo-cart';
const EMPTY_CART: MockCartState = { adds: [] };

/** cartPayload.ts tags every non-product line with `_line_role`. */
function lineRole(properties: Record<string, string>): MockCartLine['role'] {
  const parsed = LineRoleSchema.safeParse(properties._line_role);
  return parsed.success ? parsed.data : 'product';
}

export function createCartAdd(
  request: AddToCartRequest,
  payload: ShopifyAjaxAddPayload,
  addedAt: Date = new Date(),
): MockCartAdd {
  return {
    id: createId('add'),
    configurationId: request.configurationId,
    quoteId: request.quoteId,
    currency: request.currency,
    quotedTotal: request.total,
    addedAt: addedAt.toISOString(),
    payload,
    lines: request.lines.map((line) => ({
      key: createId('line'),
      role: lineRole(line.properties),
      variantId: line.variantId,
      quantity: line.quantity,
      title: line.title ?? 'Item',
      unitAmount: line.unitAmount ?? 0,
      properties: line.properties,
    })),
  };
}

// ---------------------------------------------------------------------------------------
// Pure state transitions and selectors
// ---------------------------------------------------------------------------------------

export function appendAdd(state: MockCartState, add: MockCartAdd): MockCartState {
  return { adds: [...state.adds, add] };
}

/** Removes a line. Print fees only exist to carry their tent's surcharges, so they go with it. */
export function removeLine(state: MockCartState, lineKey: string): MockCartState {
  const adds = state.adds.flatMap((add) => {
    const target = add.lines.find((line) => line.key === lineKey);
    if (!target) return [add];
    const lines = add.lines.filter(
      (line) => line !== target && !(target.role === 'product' && line.role === 'customization-fee'),
    );
    return lines.length ? [{ ...add, lines }] : [];
  });
  return { adds };
}

/** Items as the customer counts them: tents and accessories, not print-fee units. */
export function cartItemCount(state: MockCartState): number {
  return state.adds
    .flatMap((add) => add.lines)
    .filter((line) => line.role !== 'customization-fee')
    .reduce((count, line) => count + line.quantity, 0);
}

/** Sum of the cart lines in cents (before automatic discounts, like Shopify's cart subtotal). */
export function cartSubtotal(state: MockCartState): number {
  return state.adds
    .flatMap((add) => add.lines)
    .reduce((total, line) => total + line.unitAmount * line.quantity, 0);
}

// ---------------------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------------------

export function createMockCartStore(getStorage: () => StateStorage = () => sessionStorage) {
  return createStore<MockCartState>()(
    persist(() => EMPTY_CART, {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(getStorage),
      // Storage may hold anything (older versions, manual edits): only a valid cart is restored.
      merge: (persisted, current) => {
        const parsed = MockCartSchema.safeParse(persisted);
        return parsed.success ? parsed.data : current;
      },
    }),
  );
}

export type MockCartStore = ReturnType<typeof createMockCartStore>;

/** The tab's demo cart, shared by the mock adapter and the cart drawer. */
export const mockCartStore = createMockCartStore();
