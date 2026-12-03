import { describe, expect, it } from 'vitest';
import { describeDesign } from '@/core/configuration/summary';
import type { Configuration } from '@/core/model/configuration';
import { canopyTent } from '@/products/canopy-tent/product';
import { buildPricingRequest } from '@/services/api/pricingRequest';
import {
  buildAddToCartRequest,
  toShopifyAjaxPayload,
  variantNumericId,
} from '@/services/commerce/cartPayload';
import { AddToCartRequestSchema, ShopifyAjaxAddPayloadSchema } from '@/services/commerce/types';
import { CATALOGS } from '@/services/mock-server/catalog';
import { computeQuote } from '@/services/mock-server/pricingEngine';
import { blankConfiguration, imageLayer, textLayer, withLayers } from '@/test/fixtures';

/** Two rush tents with artwork and two accessories, priced by the real pricing engine. */
const configuration: Configuration = {
  ...withLayers(blankConfiguration(), { 'roof-front': [imageLayer(), textLayer()] }),
  id: 'cfg_snapshot',
  quantity: 2,
  options: {
    size: '8x8',
    frame: 'aluminum',
    frameColor: 'black',
    production: 'rush',
    addons: ['sandbags', 'stake-kit'],
  },
};

function quoteFor(config: Configuration) {
  const request = buildPricingRequest(canopyTent, config);
  return computeQuote(CATALOGS['canopy-tent'], request, { now: new Date(0), quoteId: 'qte_1' });
}

const quote = quoteFor(configuration);
const links = {
  shareUrl: 'https://shop.example/pages/tent?design=cfg_snapshot',
  productionPdfUrl: 'https://files.example/proof.pdf',
};
const request = buildAddToCartRequest({ product: canopyTent, configuration, quote, links });
const [productLine, ...extraLines] = request.lines;

describe('buildAddToCartRequest', () => {
  it("follows the quote's cart lines, with titles and amounts for cart previews", () => {
    expect(request).toMatchObject({
      configurationId: 'cfg_snapshot',
      quoteId: 'qte_1',
      currency: 'USD',
      total: quote.total,
    });
    expect(
      request.lines.map(({ variantId, quantity, title, unitAmount }) => ({
        variantId,
        quantity,
        title,
        unitAmount,
      })),
    ).toEqual(
      quote.cartLines.map(({ variantId, quantity, title, unitAmount }) => ({
        variantId,
        quantity,
        title,
        unitAmount,
      })),
    );
    expect(AddToCartRequestSchema.parse(request)).toEqual(request);
  });

  it('shows the customer their choices and design on the tent line, accessories excluded', () => {
    expect(productLine.properties).toMatchObject({
      'Tent size': '8 × 8 ft',
      Frame: 'Aluminium hex frame',
      'Frame finish': 'Black powder coat',
      'Production time': 'Rush',
      Design: describeDesign(canopyTent, configuration),
      'Design link': links.shareUrl,
    });
    expect(productLine.properties).not.toHaveProperty('Accessories');
  });

  it('links the tent line to the snapshot, the quote and the production PDF with hidden properties', () => {
    expect(productLine.properties).toMatchObject({
      _configuration_id: 'cfg_snapshot',
      _quote_id: 'qte_1',
      _quoted_unit_price: (quote.unitPrice / 100).toFixed(2),
      _production_pdf: links.productionPdfUrl,
    });
  });

  it('marks fee and accessory lines with their role only', () => {
    expect(extraLines.map((line) => line.properties)).toEqual([
      { _configuration_id: 'cfg_snapshot', _quote_id: 'qte_1', _line_role: 'customization-fee' },
      { _configuration_id: 'cfg_snapshot', _quote_id: 'qte_1', _line_role: 'addon' },
      { _configuration_id: 'cfg_snapshot', _quote_id: 'qte_1', _line_role: 'addon' },
    ]);
  });

  it('leaves out the links it was not given and the finish of a canopy-only tent', () => {
    const canopyOnly = { ...configuration, options: { ...configuration.options, frame: 'canopy-only' } };
    const bare = buildAddToCartRequest({
      product: canopyTent,
      configuration: canopyOnly,
      quote: quoteFor(canopyOnly),
    });
    const properties = bare.lines[0].properties;
    expect(properties).not.toHaveProperty('Design link');
    expect(properties).not.toHaveProperty('_production_pdf');
    expect(properties).not.toHaveProperty('Frame finish');
    expect(properties.Frame).toBe('Canopy only');
  });
});

describe('variantNumericId', () => {
  it('extracts the numeric id the Ajax Cart API expects', () => {
    expect(variantNumericId('gid://shopify/ProductVariant/44100000000301')).toBe(44100000000301);
    expect(variantNumericId('901')).toBe(901);
  });

  it('rejects ids without a number', () => {
    expect(() => variantNumericId('gid://shopify/ProductVariant/')).toThrow(/Invalid Shopify variant id/);
    expect(() => variantNumericId('sandbags')).toThrow(/Invalid Shopify variant id/);
  });
});

describe('toShopifyAjaxPayload', () => {
  it('builds a valid /cart/add.js body, line for line', () => {
    const payload = toShopifyAjaxPayload(request);
    expect(ShopifyAjaxAddPayloadSchema.parse(payload)).toEqual(payload);
    expect(payload.items).toEqual(
      request.lines.map((line) => ({
        id: variantNumericId(line.variantId),
        quantity: line.quantity,
        properties: line.properties,
      })),
    );
  });
});
