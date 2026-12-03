import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createConfiguratorStore, type ConfiguratorStore } from '@/core/store/configuratorStore';
import { addConfigurationToCart, type CheckoutResult } from '@/features/checkout/addToCartFlow';
import { showAddedToCart } from '@/features/checkout/cartDrawerStore';
import { checkoutStore } from '@/features/checkout/checkoutStore';
import { runCheckout } from '@/features/checkout/runCheckout';
import { pricingStore } from '@/features/pricing/pricingStore';
import { canopyTent } from '@/products/canopy-tent/product';
import type { Quote } from '@/services/api/contracts';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';
import { resolveCommerceAdapter } from '@/services/commerce/adapters';
import type { CommerceAdapter } from '@/services/commerce/types';
import { postToHost } from '@/services/embed/bridge';
import { toast } from '@/ui/toast';

vi.mock('@/features/checkout/addToCartFlow', () => ({ addConfigurationToCart: vi.fn() }));
vi.mock('@/features/checkout/cartDrawerStore', () => ({ showAddedToCart: vi.fn() }));
vi.mock('@/services/commerce/adapters', () => ({ resolveCommerceAdapter: vi.fn() }));
vi.mock('@/services/embed/bridge', () => ({ postToHost: vi.fn() }));
vi.mock('@/ui/toast', () => ({ toast: { show: vi.fn(), info: vi.fn(), error: vi.fn() } }));

const quote = { quoteId: 'qte_fresh', total: 77900, currency: 'USD' } as Quote;
const added: CheckoutResult = {
  ok: true,
  cart: { ok: true, message: 'Added to your cart' },
  quote,
  proofAttached: true,
};

let configurator: ConfiguratorStore;

function withAdapter(id: CommerceAdapter['id']): void {
  vi.mocked(resolveCommerceAdapter).mockReturnValue({ id, label: id, addToCart: vi.fn() });
}

/** The flow reports its fresh quote; `editMeanwhile` lets the customer change the design first. */
function flowResolvesWith(result: CheckoutResult, { editMeanwhile = false } = {}): void {
  vi.mocked(addConfigurationToCart).mockImplementation(
    async ({ product, configuration, onStep, onQuote }) => {
      onStep('pricing');
      if (editMeanwhile) configurator.getState().actions.setQuantity(4);
      onQuote(quote, pricingRequestKey(buildPricingRequest(product, configuration)));
      return result;
    },
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  configurator = createConfiguratorStore(canopyTent);
  checkoutStore.setState({ status: 'idle' });
  pricingStore.setState({ quote: null, status: 'idle', quoteKey: null, error: null });
  withAdapter('mock');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('runCheckout', () => {
  it('runs once at a time: clicks during a run are ignored', async () => {
    let finish: (result: CheckoutResult) => void = () => undefined;
    vi.mocked(addConfigurationToCart).mockImplementation(
      ({ onStep }) =>
        new Promise((resolve) => {
          onStep('pricing');
          finish = resolve;
        }),
    );

    const first = runCheckout(configurator);
    await runCheckout(configurator);
    finish(added);
    await first;

    expect(addConfigurationToCart).toHaveBeenCalledTimes(1);
    expect(checkoutStore.getState().status).toBe('done');
    vi.advanceTimersByTime(2400);
    expect(checkoutStore.getState().status).toBe('idle');
  });

  it('makes the fresh quote the price everywhere, including the embedding storefront', async () => {
    flowResolvesWith(added);
    await runCheckout(configurator);

    const { product, configuration } = configurator.getState();
    expect(pricingStore.getState()).toMatchObject({
      quote,
      status: 'ready',
      quoteKey: pricingRequestKey(buildPricingRequest(product, configuration)),
    });
    expect(postToHost).toHaveBeenCalledWith({
      type: 'price-changed',
      payload: { quoteId: 'qte_fresh', total: 77900, currency: 'USD' },
    });
  });

  it('keeps the price of a design the customer changed during the run', async () => {
    flowResolvesWith(added, { editMeanwhile: true });
    await runCheckout(configurator);

    expect(pricingStore.getState().quote).toBeNull();
    expect(postToHost).not.toHaveBeenCalled();
  });

  it('opens the demo cart on the design just added', async () => {
    flowResolvesWith(added);
    await runCheckout(configurator);

    expect(toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'success', title: 'Added to your cart' }),
    );
    expect(showAddedToCart).toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('sends Shopify customers to their cart, and says when the proof follows later', async () => {
    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign } });
    withAdapter('shopify-ajax');
    flowResolvesWith({
      ...added,
      cart: { ok: true, message: 'Added to your cart', cartUrl: '/cart' },
      proofAttached: false,
    });

    await runCheckout(configurator);
    expect(toast.info).toHaveBeenCalledWith('Your proof will follow', expect.any(String));
    expect(assign).not.toHaveBeenCalled();
    vi.advanceTimersByTime(900);
    expect(assign).toHaveBeenCalledWith('/cart');
    expect(showAddedToCart).not.toHaveBeenCalled();
  });

  it('explains which step failed and lets the customer try again', async () => {
    flowResolvesWith({ ok: false, failedStep: 'saving', message: 'Invalid configuration.' });
    await runCheckout(configurator);

    expect(toast.error).toHaveBeenCalledWith("We couldn't save your design", 'Invalid configuration.');
    expect(checkoutStore.getState().status).toBe('error');

    await runCheckout(configurator);
    expect(addConfigurationToCart).toHaveBeenCalledTimes(2);
  });
});
