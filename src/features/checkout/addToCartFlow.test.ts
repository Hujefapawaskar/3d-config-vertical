import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConfiguration } from '@/core/configuration/createConfiguration';
import { addConfigurationToCart, type CheckoutStep } from '@/features/checkout/addToCartFlow';
import { generateProductionPdf } from '@/features/production-pdf';
import { canopyTent } from '@/products/canopy-tent/product';
import { api } from '@/services/api';
import type { Quote } from '@/services/api/contracts';
import { ApiError } from '@/services/api/httpClient';
import { buildPricingRequest, pricingRequestKey } from '@/services/api/pricingRequest';
import type { CartResult, CommerceAdapter } from '@/services/commerce/types';

vi.mock('@/services/api', () => ({
  api: {
    pricing: { quote: vi.fn() },
    configurations: { save: vi.fn() },
    productionDocuments: { upload: vi.fn() },
  },
}));
vi.mock('@/features/production-pdf', () => ({ generateProductionPdf: vi.fn() }));

const SHARE_URL = 'https://configurator.example/?design=cfg_snapshot';
const PDF_URL = 'https://files.example/proof.pdf';

const quote: Quote = {
  quoteId: 'qte_fresh',
  productId: canopyTent.id,
  currency: 'USD',
  quantity: 1,
  lines: [],
  unitPrice: 77900,
  subtotal: 77900,
  discountTotal: 0,
  total: 77900,
  optionDeltas: {},
  rateCard: [],
  cartLines: [
    {
      role: 'product',
      variantId: 'gid://shopify/ProductVariant/301',
      quantity: 1,
      title: 'Tent',
      unitAmount: 69900,
    },
    {
      role: 'customization-fee',
      variantId: 'gid://shopify/ProductVariant/999',
      quantity: 80,
      title: 'Custom print fee',
      unitAmount: 100,
    },
  ],
  expiresAt: '2030-01-01T00:00:00.000Z',
};

const configuration = createConfiguration(canopyTent);

function checkout(cart: CartResult = { ok: true, message: 'Added to your cart' }) {
  const addToCart = vi.fn<CommerceAdapter['addToCart']>().mockResolvedValue(cart);
  const steps: CheckoutStep[] = [];
  const onQuote = vi.fn();
  const result = addConfigurationToCart({
    product: canopyTent,
    configuration,
    adapter: { id: 'mock', label: 'Demo cart', addToCart },
    onStep: (step) => steps.push(step),
    onQuote,
  });
  return { result, addToCart, steps, onQuote };
}

beforeEach(() => {
  vi.mocked(api.pricing.quote).mockResolvedValue(quote);
  vi.mocked(api.configurations.save).mockResolvedValue({
    configurationId: 'cfg_snapshot',
    savedAt: '2026-12-03T10:00:00.000Z',
    shareUrl: SHARE_URL,
  });
  vi.mocked(generateProductionPdf).mockResolvedValue({
    blob: new Blob(['%PDF']),
    fileName: 'proof.pdf',
    pageCount: 4,
  });
  vi.mocked(api.productionDocuments.upload).mockResolvedValue({
    documentId: 'doc_1',
    configurationId: 'cfg_snapshot',
    url: PDF_URL,
  });
});

describe('addConfigurationToCart', () => {
  it('prices, saves, documents and adds the saved snapshot', async () => {
    const { result, addToCart, steps, onQuote } = checkout();

    expect(await result).toEqual({
      ok: true,
      cart: { ok: true, message: 'Added to your cart' },
      quote,
      proofAttached: true,
    });
    expect(steps).toEqual(['pricing', 'saving', 'documenting', 'adding']);
    expect(onQuote).toHaveBeenCalledWith(
      quote,
      pricingRequestKey(buildPricingRequest(canopyTent, configuration)),
    );

    const snapshot = { ...configuration, id: 'cfg_snapshot' };
    expect(generateProductionPdf).toHaveBeenCalledWith(
      expect.objectContaining({ configuration: snapshot, quote, shareUrl: SHARE_URL }),
    );
    expect(api.productionDocuments.upload).toHaveBeenCalledWith(
      'cfg_snapshot',
      expect.any(Blob),
      'proof.pdf',
    );

    const [request] = addToCart.mock.calls[0];
    expect(request).toMatchObject({ configurationId: 'cfg_snapshot', quoteId: 'qte_fresh', total: 77900 });
    expect(request.lines[0].properties).toMatchObject({
      'Design link': SHARE_URL,
      _configuration_id: 'cfg_snapshot',
      _quote_id: 'qte_fresh',
      _production_pdf: PDF_URL,
    });
  });

  it('never blocks the sale on the production proof', async () => {
    vi.mocked(generateProductionPdf).mockRejectedValue(new Error('WebGL context lost'));
    const { result, addToCart } = checkout();

    expect(await result).toMatchObject({ ok: true, proofAttached: false });
    expect(addToCart.mock.calls[0][0].lines[0].properties).not.toHaveProperty('_production_pdf');
  });

  it('reports the step that failed, in words for the customer', async () => {
    vi.mocked(api.configurations.save).mockRejectedValue(
      new ApiError('Invalid configuration.', 400, 'invalid_configuration'),
    );
    const { result, addToCart } = checkout();

    expect(await result).toEqual({ ok: false, failedStep: 'saving', message: 'Invalid configuration.' });
    expect(addToCart).not.toHaveBeenCalled();
  });

  it('hides technical error messages', async () => {
    vi.mocked(api.pricing.quote).mockRejectedValue(
      new ApiError('Request failed with status 502', 502, 'http_error'),
    );
    const { result, onQuote } = checkout();

    expect(await result).toEqual({
      ok: false,
      failedStep: 'pricing',
      message: 'Something went wrong on our side. Please try again.',
    });
    expect(onQuote).not.toHaveBeenCalled();
  });

  it("passes the cart's refusal on", async () => {
    const { result } = checkout({ ok: false, message: 'All 1 Custom tent are in your cart.' });
    expect(await result).toEqual({
      ok: false,
      failedStep: 'adding',
      message: 'All 1 Custom tent are in your cart.',
    });
  });
});
