import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import {
  addConfigurationToCart,
  type CheckoutResult,
  type CheckoutStep,
} from '@/features/checkout/addToCartFlow';
import { showAddedToCart } from '@/features/checkout/cartDrawerStore';
import { checkoutStore, isCheckoutBusy, type CheckoutStatus } from '@/features/checkout/checkoutStore';
import { pricingStore } from '@/features/pricing/pricingStore';
import { formatMoney } from '@/lib/money';
import type { Quote } from '@/services/api/contracts';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';
import { resolveCommerceAdapter } from '@/services/commerce/adapters';
import type { CommerceAdapter } from '@/services/commerce/types';
import { postToHost } from '@/services/embed/bridge';
import { toast } from '@/ui/toast';

/** How long "Added to cart" or the failure stays on the buttons before they reset. */
const RESULT_VISIBLE_MS = 2400;
/** Lets the customer see the confirmation before the Shopify cart page opens. */
const CART_REDIRECT_DELAY_MS = 900;

const FAILURE_TITLES: Record<CheckoutStep, string> = {
  pricing: "We couldn't confirm your price",
  saving: "We couldn't save your design",
  documenting: "We couldn't prepare your proof",
  adding: "We couldn't add this to your cart",
};

let resetTimer: ReturnType<typeof setTimeout> | undefined;

function setStatus(status: CheckoutStatus): void {
  clearTimeout(resetTimer);
  checkoutStore.setState({ status });
}

function showOutcome(status: 'done' | 'error'): void {
  setStatus(status);
  resetTimer = setTimeout(() => checkoutStore.setState({ status: 'idle' }), RESULT_VISIBLE_MS);
}

/**
 * The add-to-cart quote is authoritative, so every price display (in the app and on an
 * embedding storefront) switches to it – unless the customer has edited the design since
 * the click, in which case the pricing sync is already pricing the newer design.
 */
function publishQuote(configurator: ConfiguratorStore, quote: Quote, quoteKey: string): void {
  const { product, configuration } = configurator.getState();
  if (pricingRequestKey(buildPricingRequest(product, configuration)) !== quoteKey) return;
  pricingStore.setState({ quote, status: 'ready', quoteKey, error: null });
  postToHost({
    type: 'price-changed',
    payload: { quoteId: quote.quoteId, total: quote.total, currency: quote.currency },
  });
}

/** Opens the cart in the top window: the storefront itself when the configurator is embedded. */
function openCartPage(url: string): void {
  window.open(url, '_top');
}

function announceSuccess(
  { cart, quote, proofAttached }: Extract<CheckoutResult, { ok: true }>,
  adapter: CommerceAdapter,
  shownTotal: number | undefined,
): void {
  const { cartUrl } = cart;
  const priceChanged = shownTotal !== undefined && shownTotal !== quote.total;
  toast.show({
    tone: 'success',
    title: cart.message,
    description: priceChanged
      ? `Your current price is ${formatMoney(quote.total, quote.currency)}.`
      : undefined,
    action: cartUrl ? { label: 'View cart', onClick: () => openCartPage(cartUrl) } : undefined,
  });
  if (!proofAttached) {
    toast.info('Your proof will follow', 'Our team prepares the production proof from your saved design.');
  }

  // After the add: the demo shows its drawer, a Shopify page goes to the cart, and an
  // embedding storefront decides for itself (embed.js `data-after-add`).
  if (adapter.id === 'mock') showAddedToCart();
  if (adapter.id === 'shopify-ajax' && cartUrl) {
    setTimeout(() => window.location.assign(cartUrl), CART_REDIRECT_DELAY_MS);
  }
}

/**
 * Adds the configurator's current design to the cart. Ignored while a run is in progress,
 * so double clicks or several buttons can never add the same design twice.
 */
export async function runCheckout(configurator: ConfiguratorStore): Promise<void> {
  if (isCheckoutBusy(checkoutStore.getState().status)) return;
  const adapter = resolveCommerceAdapter();
  const { product, configuration } = configurator.getState();
  const shownTotal = pricingStore.getState().quote?.total;

  const result = await addConfigurationToCart({
    product,
    configuration,
    adapter,
    onStep: setStatus,
    onQuote: (quote, quoteKey) => publishQuote(configurator, quote, quoteKey),
  });
  if (result.ok) {
    showOutcome('done');
    announceSuccess(result, adapter, shownTotal);
  } else {
    showOutcome('error');
    toast.error(FAILURE_TITLES[result.failedStep], result.message);
  }
}
