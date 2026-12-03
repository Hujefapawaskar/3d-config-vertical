import type { Configuration } from '@/core/model/configuration';
import type { ProductDefinition } from '@/core/model/product';
import { attachProductionProof } from '@/features/checkout/productionProof';
import { api } from '@/services/api';
import type { Quote } from '@/services/api/contracts';
import { ApiError } from '@/services/api/httpClient';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';
import { buildAddToCartRequest } from '@/services/commerce/cartPayload';
import type { CartResult, CommerceAdapter } from '@/services/commerce/types';

/**
 * The add-to-cart pipeline, free of UI concerns:
 *   1. pricing      a fresh quote: the price at add-to-cart time is the one charged
 *   2. saving       an immutable snapshot of the design under a new server id, which the cart
 *                   line, the production PDF and the share link all reference
 *   3. documenting  the production PDF of that snapshot (optional, see attachProductionProof)
 *   4. adding       the cart request built from the quote, delivered by the commerce adapter
 */
export type CheckoutStep = 'pricing' | 'saving' | 'documenting' | 'adding';

export interface CheckoutInput {
  product: ProductDefinition;
  /** The design as the customer saw it when they clicked. */
  configuration: Configuration;
  adapter: CommerceAdapter;
  /** Reports each step as it starts; the first report happens synchronously. */
  onStep(step: CheckoutStep): void;
  /** Receives the fresh quote with the pricing request key it answers, as soon as it arrives. */
  onQuote(quote: Quote, quoteKey: string): void;
}

export type CheckoutResult =
  | {
      ok: true;
      cart: CartResult;
      quote: Quote;
      /** False when the order went ahead without the production PDF. */
      proofAttached: boolean;
    }
  | {
      ok: false;
      failedStep: CheckoutStep;
      /** Written for the customer. */
      message: string;
    };

const QUOTE_TIMEOUT_MS = 15_000;

const SLOW_MESSAGE = 'This is taking longer than expected. Please try again.';
const GENERIC_MESSAGE = 'Something went wrong on our side. Please try again.';

/** The API client's messages are written for customers, except its bare "status 500" fallback. */
function customerMessage(error: unknown): string {
  if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return SLOW_MESSAGE;
  }
  if (error instanceof ApiError && error.code !== 'http_error') return error.message;
  return GENERIC_MESSAGE;
}

export async function addConfigurationToCart({
  product,
  configuration,
  adapter,
  onStep,
  onQuote,
}: CheckoutInput): Promise<CheckoutResult> {
  let step: CheckoutStep = 'pricing';
  const enter = (next: CheckoutStep) => {
    step = next;
    onStep(next);
  };

  try {
    enter('pricing');
    const pricingRequest = buildPricingRequest(product, configuration);
    const quote = await api.pricing.quote(pricingRequest, { signal: AbortSignal.timeout(QUOTE_TIMEOUT_MS) });
    onQuote(quote, pricingRequestKey(pricingRequest));

    enter('saving');
    const saved = await api.configurations.save(configuration);
    const snapshot: Configuration = { ...configuration, id: saved.configurationId };

    enter('documenting');
    const productionPdfUrl = await attachProductionProof({
      product,
      configuration: snapshot,
      quote,
      shareUrl: saved.shareUrl,
    });

    enter('adding');
    const request = buildAddToCartRequest({
      product,
      configuration: snapshot,
      quote,
      links: { shareUrl: saved.shareUrl, productionPdfUrl },
    });
    const cart = await adapter.addToCart(request);
    if (!cart.ok) return { ok: false, failedStep: 'adding', message: cart.message };

    return { ok: true, cart, quote, proofAttached: productionPdfUrl !== undefined };
  } catch (error) {
    return { ok: false, failedStep: step, message: customerMessage(error) };
  }
}
