import { describe, expect, it } from 'vitest';
import { QuoteSchema, type PricingRequest, type Quote } from '@/services/api/contracts';
import { CATALOGS } from '@/services/mock-server/catalog';
import {
  computeQuote,
  findVariant,
  PricingError,
  unitPriceOf,
  volumeTierFor,
} from '@/services/mock-server/pricingEngine';
import { canopyTent } from '@/products/canopy-tent/product';

const catalog = CATALOGS['canopy-tent'];
const NOW = new Date('2026-12-03T10:00:00.000Z');

type Artwork = Record<string, { images?: number; texts?: number }>;

/** A pricing request: default options unless overridden, artwork counts per panel. */
function request({
  options = {},
  quantity = 1,
  artwork = {},
}: { options?: PricingRequest['options']; quantity?: number; artwork?: Artwork } = {}): PricingRequest {
  return {
    productId: 'canopy-tent',
    currency: 'USD',
    quantity,
    options: {
      size: '8x8',
      frame: 'aluminum',
      frameColor: 'silver',
      production: 'standard',
      addons: [],
      ...options,
    },
    sections: canopyTent.sections.map((section) => ({
      sectionId: section.id,
      groupId: section.groupId,
      images: artwork[section.id]?.images ?? 0,
      texts: artwork[section.id]?.texts ?? 0,
    })),
  };
}

const quote = (pricing: PricingRequest): Quote =>
  computeQuote(catalog, pricing, { now: NOW, quoteId: 'qte_test' });
const lineOf = (result: Quote, code: string) => result.lines.find((line) => line.code === code);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

describe('tent price', () => {
  it.each([
    ['5x5', 'aluminum', 'silver', 49900],
    ['5x5', 'aluminum', 'black', 52900],
    ['6.5x6.5', 'aluminum', 'white', 63900],
    ['8x8', 'aluminum', 'silver', 69900],
    ['8x8', 'aluminum', 'black', 74900],
    ['8x8', 'canopy-only', 'silver', 45900],
    ['5x5', 'canopy-only', 'white', 29900],
  ])('prices a %s tent with %s frame (%s) from its variant', (size, frame, frameColor, price) => {
    const result = quote(request({ options: { size, frame, frameColor } }));
    expect(lineOf(result, 'base')).toMatchObject({
      kind: 'base',
      unitAmount: price,
      quantity: 1,
      amount: price,
    });
    expect(result.unitPrice).toBe(price);
    expect(result.total).toBe(price);
  });

  it('ignores the frame finish of a canopy-only tent', () => {
    const black = findVariant(catalog, { size: '6.5x6.5', frame: 'canopy-only', frameColor: 'black' });
    const none = findVariant(catalog, { size: '6.5x6.5', frame: 'canopy-only' });
    expect(black).toBe(none);
    expect(black.price).toBe(37900);
  });

  it('assumes the default finish when the request has none (inactive group)', () => {
    expect(findVariant(catalog, { size: '8x8', frame: 'aluminum' }).sku).toBe('CT-8X8-AL-SILVER');
  });

  it('adds the rush surcharge to every tent', () => {
    const result = quote(request({ options: { production: 'rush' }, quantity: 2 }));
    expect(lineOf(result, 'option.production.rush')).toMatchObject({
      kind: 'option',
      unitAmount: 9900,
      amount: 19800,
    });
    expect(result.unitPrice).toBe(69900 + 9900);
  });
});

describe('customization fees', () => {
  it('charges each panel that carries artwork, by panel group', () => {
    const result = quote(
      request({
        artwork: { 'roof-front': { images: 1 }, 'roof-back': { texts: 1 }, 'valance-left': { texts: 1 } },
      }),
    );
    expect(lineOf(result, 'artwork.roof')).toMatchObject({ unitAmount: 6000, detail: '2 peaks × $30.00' });
    expect(lineOf(result, 'artwork.valance')).toMatchObject({
      unitAmount: 2000,
      detail: '1 valance × $20.00',
    });
    expect(lineOf(result, 'artwork.extra-element')).toBeUndefined();
  });

  it('charges every element beyond the first on a panel', () => {
    const result = quote(
      request({ artwork: { 'roof-front': { images: 2, texts: 1 }, 'valance-back': { texts: 1 } } }),
    );
    expect(lineOf(result, 'artwork.extra-element')).toMatchObject({ unitAmount: 1000, detail: '2 × $5.00' });
    expect(result.unitPrice).toBe(69900 + 3000 + 2000 + 1000);
  });

  it('adds nothing for a colour-only design', () => {
    expect(quote(request()).lines.map((line) => line.kind)).toEqual(['base']);
  });

  it('publishes the rate card shown next to the design tools', () => {
    expect(quote(request()).rateCard).toEqual([
      { code: 'artwork.roof', label: 'Artwork on canopy peaks', unitAmount: 3000 },
      { code: 'artwork.valance', label: 'Artwork on valances', unitAmount: 2000 },
      { code: 'artwork.extra-element', label: 'Additional design elements', unitAmount: 500 },
    ]);
  });
});

describe('accessories and quantity', () => {
  it('adds each accessory once per tent and ignores unknown ones', () => {
    const result = quote(
      request({ options: { addons: ['sandbags', 'roller-bag', 'umbrella'] }, quantity: 3 }),
    );
    expect(lineOf(result, 'addon.sandbags')).toMatchObject({
      kind: 'addon',
      unitAmount: 4900,
      quantity: 3,
      amount: 14700,
    });
    expect(lineOf(result, 'addon.roller-bag')).toMatchObject({ amount: 23700 });
    expect(result.lines.filter((line) => line.kind === 'addon')).toHaveLength(2);
  });

  it.each([
    [1, 0],
    [2, 5],
    [4, 5],
    [5, 10],
    [9, 10],
    [10, 15],
    [250, 15],
  ])('discounts an order of %d tents by %d percent', (quantity, percentOff) => {
    expect(volumeTierFor(catalog, quantity)?.percentOff ?? 0).toBe(percentOff);
    const result = quote(request({ quantity, artwork: { 'roof-front': { texts: 1 } } }));
    const unitDiscount = Math.round((result.unitPrice * percentOff) / 100);
    expect(result.discountTotal).toBe(percentOff ? -unitDiscount * quantity : 0);
    expect(lineOf(result, 'discount.volume')?.label ?? 'none').toBe(
      percentOff ? `Volume discount (${percentOff}%)` : 'none',
    );
  });

  it('discounts the tents, never the accessories', () => {
    const plain = quote(request({ quantity: 5 }));
    const withBags = quote(request({ quantity: 5, options: { addons: ['roller-bag'] } }));
    expect(withBags.discountTotal).toBe(plain.discountTotal);
    expect(withBags.total - plain.total).toBe(7900 * 5);
  });
});

describe('quote totals', () => {
  const requests = [
    request(),
    request({ options: { production: 'rush', addons: ['stake-kit'] }, quantity: 2 }),
    request({
      artwork: { 'roof-left': { images: 3, texts: 2 }, 'valance-front': { texts: 1 } },
      quantity: 7,
    }),
    request({
      options: { size: '5x5', frame: 'canopy-only', addons: ['sandbags', 'roller-bag'] },
      quantity: 12,
    }),
  ];

  it.each(requests)('adds up (#%#)', (pricing) => {
    const result = quote(pricing);
    for (const line of result.lines) expect(line.amount).toBe(line.unitAmount * line.quantity);
    const isDiscount = (kind: string) => kind === 'discount';
    expect(result.subtotal).toBe(sum(result.lines.filter((l) => !isDiscount(l.kind)).map((l) => l.amount)));
    expect(result.discountTotal).toBe(
      sum(result.lines.filter((l) => isDiscount(l.kind)).map((l) => l.amount)),
    );
    expect(result.discountTotal).toBeLessThanOrEqual(0);
    expect(result.total).toBe(result.subtotal + result.discountTotal);
    const perTent = result.lines.filter((line) => ['base', 'option', 'customization'].includes(line.kind));
    expect(result.unitPrice).toBe(sum(perTent.map((line) => line.unitAmount)));
    expect(result.unitPrice).toBe(unitPriceOf(catalog, pricing));
  });

  it.each(requests)('turns into Shopify cart lines that charge the subtotal (#%#)', (pricing) => {
    const result = quote(pricing);
    const variant = findVariant(catalog, pricing.options);
    const [product, ...rest] = result.cartLines;
    expect(product).toEqual({
      role: 'product',
      variantId: variant.variantId,
      quantity: pricing.quantity,
      title: variant.title,
      unitAmount: variant.price,
    });
    const surcharge = result.unitPrice - variant.price;
    const fee = rest.find((line) => line.role === 'customization-fee');
    expect(fee?.quantity ?? 0).toBe(Math.ceil(surcharge / 100) * pricing.quantity);
    expect(fee?.unitAmount ?? 100).toBe(100);
    expect(rest.filter((line) => line.role === 'addon')).toHaveLength(
      result.lines.filter((line) => line.kind === 'addon').length,
    );
    expect(sum(result.cartLines.map((line) => line.unitAmount * line.quantity))).toBe(result.subtotal);
  });

  it('stamps the quote id, currency and a 30-minute expiry, and matches the API contract', () => {
    const result = quote(request());
    expect(result).toMatchObject({
      quoteId: 'qte_test',
      productId: 'canopy-tent',
      currency: 'USD',
      quantity: 1,
    });
    expect(result.expiresAt).toBe('2026-12-03T10:30:00.000Z');
    expect(QuoteSchema.parse(result)).toEqual(result);
  });

  it('is deterministic', () => {
    const pricing = requests[2];
    expect(quote(pricing)).toEqual(quote(pricing));
  });
});

describe('option deltas', () => {
  it('prices every alternative against the current selection', () => {
    expect(quote(request()).optionDeltas).toEqual({
      size: { '5x5': -20000, '6.5x6.5': -10000, '8x8': 0 },
      frame: { aluminum: 0, 'canopy-only': -24000 },
      frameColor: { silver: 0, black: 5000, white: 5000 },
      production: { standard: 0, rush: 9900 },
      addons: { 'roller-bag': 7900, sandbags: 4900, 'stake-kit': 1900 },
    });
  });

  it('is relative to the selected value (rush selected: standard saves $99)', () => {
    expect(quote(request({ options: { production: 'rush' } })).optionDeltas.production).toEqual({
      standard: -9900,
      rush: 0,
    });
  });

  it('makes finishes free for a canopy-only tent and prices the frame with the default finish', () => {
    // The client omits the inactive finish group (see buildPricingRequest).
    const { frameColor: _inactive, ...options } = request({ options: { frame: 'canopy-only' } }).options;
    const { optionDeltas } = quote({ ...request(), options });
    expect(optionDeltas.frameColor).toEqual({ silver: 0, black: 0, white: 0 });
    expect(optionDeltas.frame.aluminum).toBe(69900 - 45900);
  });

  it('does not depend on the design (fees are the same for every size)', () => {
    const artwork = { 'roof-front': { images: 2 }, 'valance-left': { texts: 1 } };
    expect(quote(request({ artwork })).optionDeltas).toEqual(quote(request()).optionDeltas);
  });
});

describe('errors', () => {
  it('rejects an option combination that is not sold', () => {
    const attempt = () => quote(request({ options: { size: '10x10' } }));
    expect(attempt).toThrow(PricingError);
    expect(attempt).toThrow(expect.objectContaining({ code: 'unknown_variant' }));
  });

  it('rejects a quantity below one', () => {
    expect(() => quote(request({ quantity: 0 }))).toThrow(
      expect.objectContaining({ code: 'invalid_quantity' }),
    );
  });
});
