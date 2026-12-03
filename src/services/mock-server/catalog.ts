import type { Cents } from '@/lib/money';

/**
 * Backend-owned price catalog (what the real system would read from Shopify / the ERP).
 * The configurator UI never imports this file – it only ever sees quotes.
 *
 * Variant model (mirrors the Shopify product): Size × Frame × Frame finish, where the
 * "canopy only" variants have no finish. Everything else that costs money is either a
 * per-tent surcharge, a customization fee, an add-on product or a volume discount.
 */

export interface CatalogVariant {
  /** Option values this variant represents; options not listed are ignored when matching. */
  match: Record<string, string>;
  /** Shopify ProductVariant GID. */
  variantId: string;
  sku: string;
  title: string;
  price: Cents;
}

export interface PanelFee {
  code: string;
  label: string;
  /** Singular noun used in explanations ("2 peaks × $30.00"). */
  unit: string;
  amount: Cents;
}

export interface ProductCatalog {
  productId: string;
  currency: string;
  /** Every priced option value, used to compute "what if" deltas for the UI. */
  optionSpace: Record<string, string[]>;
  /** Values assumed for options the request omits (e.g. finish when switching to a frame). */
  defaults: Record<string, string>;
  variants: CatalogVariant[];
  /** Per-tent surcharges of non-variant options: option id → value id → fee. */
  optionSurcharges: Record<string, Record<string, { label: string; amount: Cents }>>;
  customization: {
    /** Fee per panel that carries artwork, by section group. */
    panelFees: Record<string, PanelFee>;
    /** Elements per panel covered by the panel fee. */
    includedElementsPerPanel: number;
    extraElement: { code: string; label: string; amount: Cents };
  };
  addons: Record<string, { variantId: string; title: string; price: Cents }>;
  /** Applied to configured tents (not add-ons); highest matching tier wins. */
  volumeTiers: Array<{ minQuantity: number; percentOff: number }>;
  /**
   * $1.00 "Custom print fee" variant. Surcharges are carried into the Shopify cart as
   * N units of it (works on every Shopify plan; see README for Cart Transform / Draft
   * Order alternatives).
   */
  feeVariant: { variantId: string; title: string; unitAmount: Cents };
  quoteTtlMinutes: number;
}

const gid = (id: number) => `gid://shopify/ProductVariant/${id}`;

function tentVariants(
  size: string,
  sizeLabel: string,
  firstId: number,
  prices: { canopyOnly: Cents; silver: Cents; black: Cents; white: Cents },
): CatalogVariant[] {
  const sku = `CT-${size.replace(/\./g, '').replace('x', 'X')}`;
  return [
    {
      match: { size, frame: 'canopy-only' },
      variantId: gid(firstId),
      sku: `${sku}-CANOPY`,
      title: `${sizeLabel} canopy only`,
      price: prices.canopyOnly,
    },
    ...(['silver', 'black', 'white'] as const).map((finish, index) => ({
      match: { size, frame: 'aluminum', frameColor: finish },
      variantId: gid(firstId + index + 1),
      sku: `${sku}-AL-${finish.toUpperCase()}`,
      title: `${sizeLabel} tent · ${finish} aluminium frame`,
      price: prices[finish],
    })),
  ];
}

export const CATALOGS: Record<string, ProductCatalog> = {
  'canopy-tent': {
    productId: 'canopy-tent',
    currency: 'USD',
    optionSpace: {
      size: ['5x5', '6.5x6.5', '8x8'],
      frame: ['aluminum', 'canopy-only'],
      frameColor: ['silver', 'black', 'white'],
      production: ['standard', 'rush'],
    },
    defaults: { frameColor: 'silver', production: 'standard' },
    variants: [
      ...tentVariants('5x5', '5×5 ft', 44100000000100, {
        canopyOnly: 29900,
        silver: 49900,
        black: 52900,
        white: 52900,
      }),
      ...tentVariants('6.5x6.5', '6.5×6.5 ft', 44100000000200, {
        canopyOnly: 37900,
        silver: 59900,
        black: 63900,
        white: 63900,
      }),
      ...tentVariants('8x8', '8×8 ft', 44100000000300, {
        canopyOnly: 45900,
        silver: 69900,
        black: 74900,
        white: 74900,
      }),
    ],
    optionSurcharges: {
      production: { rush: { label: 'Rush production (2 business days)', amount: 9900 } },
    },
    customization: {
      panelFees: {
        roof: { code: 'artwork.roof', label: 'Artwork on canopy peaks', unit: 'peak', amount: 3000 },
        valance: { code: 'artwork.valance', label: 'Artwork on valances', unit: 'valance', amount: 2000 },
      },
      includedElementsPerPanel: 1,
      extraElement: { code: 'artwork.extra-element', label: 'Additional design elements', amount: 500 },
    },
    addons: {
      'roller-bag': { variantId: gid(44100000000901), title: 'Wheeled roller bag', price: 7900 },
      sandbags: { variantId: gid(44100000000902), title: 'Sandbag weights (set of 4)', price: 4900 },
      'stake-kit': { variantId: gid(44100000000903), title: 'Stake & rope kit', price: 1900 },
    },
    volumeTiers: [
      { minQuantity: 2, percentOff: 5 },
      { minQuantity: 5, percentOff: 10 },
      { minQuantity: 10, percentOff: 15 },
    ],
    feeVariant: { variantId: gid(44100000000999), title: 'Custom print fee', unitAmount: 100 },
    quoteTtlMinutes: 30,
  },
};
