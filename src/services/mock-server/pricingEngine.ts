import { formatMoney, type Cents } from '@/lib/money';
import type { CartLine, PricingRequest, Quote, QuoteLine } from '@/services/api/contracts';
import type { CatalogVariant, ProductCatalog } from '@/services/mock-server/catalog';

/**
 * Pricing engine – what the pricing service runs on the server.
 *
 * Pure and deterministic (time and id are injected), so every rule is unit-tested:
 *   unit price  = variant price + option surcharges + customization fees      (per tent)
 *   subtotal    = unit price × quantity + add-ons × quantity
 *   discount    = volume tier % of the configured tents (add-ons excluded)
 *   total       = subtotal − discount
 */

export class PricingError extends Error {
  readonly code: 'unknown_variant' | 'invalid_quantity';
  constructor(code: PricingError['code'], message: string) {
    super(message);
    this.name = 'PricingError';
    this.code = code;
  }
}

type PerTentLine = Omit<QuoteLine, 'quantity' | 'amount'>;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const asList = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value : value ? [value] : [];

export function findVariant(catalog: ProductCatalog, options: PricingRequest['options']): CatalogVariant {
  const resolved: Record<string, string> = { ...catalog.defaults };
  for (const [key, value] of Object.entries(options)) {
    if (typeof value === 'string' && value) resolved[key] = value;
  }
  const variant = catalog.variants.find((candidate) =>
    Object.entries(candidate.match).every(([key, value]) => resolved[key] === value),
  );
  if (!variant) throw new PricingError('unknown_variant', 'This combination of options is not available.');
  return variant;
}

/** Lines that make up the price of ONE configured tent. */
function perTentLines(
  catalog: ProductCatalog,
  request: PricingRequest,
  variant: CatalogVariant,
): PerTentLine[] {
  const lines: PerTentLine[] = [
    { code: 'base', kind: 'base', label: variant.title, unitAmount: variant.price },
  ];

  for (const [optionId, values] of Object.entries(catalog.optionSurcharges)) {
    const selected = request.options[optionId];
    for (const [valueId, fee] of Object.entries(values)) {
      if (selected === valueId) {
        lines.push({
          code: `option.${optionId}.${valueId}`,
          kind: 'option',
          label: fee.label,
          unitAmount: fee.amount,
        });
      }
    }
  }

  const { panelFees, includedElementsPerPanel, extraElement } = catalog.customization;
  for (const [groupId, fee] of Object.entries(panelFees)) {
    const panels = request.sections.filter((s) => s.groupId === groupId && s.images + s.texts > 0).length;
    if (panels > 0) {
      lines.push({
        code: fee.code,
        kind: 'customization',
        label: fee.label,
        detail: `${panels} ${fee.unit}${panels > 1 ? 's' : ''} × ${formatMoney(fee.amount, catalog.currency)}`,
        unitAmount: panels * fee.amount,
      });
    }
  }

  const extras = sum(request.sections.map((s) => Math.max(0, s.images + s.texts - includedElementsPerPanel)));
  if (extras > 0) {
    lines.push({
      code: extraElement.code,
      kind: 'customization',
      label: extraElement.label,
      detail: `${extras} × ${formatMoney(extraElement.amount, catalog.currency)}`,
      unitAmount: extras * extraElement.amount,
    });
  }
  return lines;
}

export function unitPriceOf(catalog: ProductCatalog, request: PricingRequest): Cents {
  return sum(
    perTentLines(catalog, request, findVariant(catalog, request.options)).map((line) => line.unitAmount),
  );
}

export function volumeTierFor(catalog: ProductCatalog, quantity: number) {
  return [...catalog.volumeTiers]
    .sort((a, b) => b.minQuantity - a.minQuantity)
    .find((t) => quantity >= t.minQuantity);
}

/** Per-tent price difference of every alternative option value (see QuoteSchema.optionDeltas). */
function optionDeltas(
  catalog: ProductCatalog,
  request: PricingRequest,
  unitPrice: Cents,
): Quote['optionDeltas'] {
  const deltas: Quote['optionDeltas'] = {};
  for (const [optionId, values] of Object.entries(catalog.optionSpace)) {
    deltas[optionId] = {};
    for (const valueId of values) {
      try {
        const alternative = { ...request, options: { ...request.options, [optionId]: valueId } };
        deltas[optionId][valueId] = unitPriceOf(catalog, alternative) - unitPrice;
      } catch {
        // Combination not sold – no hint for this value.
      }
    }
  }
  deltas.addons = Object.fromEntries(Object.entries(catalog.addons).map(([id, addon]) => [id, addon.price]));
  return deltas;
}

/**
 * Shopify representation: the variant line at its catalog price, surcharges as units of
 * the $1 fee variant, add-ons as their own products. The volume discount is configured
 * as a Shopify automatic discount, so it is not a cart line.
 */
function cartLines(
  catalog: ProductCatalog,
  request: PricingRequest,
  variant: CatalogVariant,
  unitPrice: Cents,
): CartLine[] {
  const quantity = request.quantity;
  const lines: CartLine[] = [
    {
      role: 'product',
      variantId: variant.variantId,
      quantity,
      title: variant.title,
      unitAmount: variant.price,
    },
  ];
  const surcharge = unitPrice - variant.price;
  if (surcharge > 0) {
    lines.push({
      role: 'customization-fee',
      variantId: catalog.feeVariant.variantId,
      quantity: Math.ceil(surcharge / catalog.feeVariant.unitAmount) * quantity,
      title: catalog.feeVariant.title,
      unitAmount: catalog.feeVariant.unitAmount,
    });
  }
  for (const addonId of asList(request.options.addons)) {
    const addon = catalog.addons[addonId];
    if (addon)
      lines.push({
        role: 'addon',
        variantId: addon.variantId,
        quantity,
        title: addon.title,
        unitAmount: addon.price,
      });
  }
  return lines;
}

export function computeQuote(
  catalog: ProductCatalog,
  request: PricingRequest,
  { now, quoteId }: { now: Date; quoteId: string },
): Quote {
  if (request.quantity < 1) throw new PricingError('invalid_quantity', 'Quantity must be at least 1.');
  const variant = findVariant(catalog, request.options);
  const quantity = request.quantity;

  const tentLines = perTentLines(catalog, request, variant);
  const unitPrice = sum(tentLines.map((line) => line.unitAmount));
  const lines: QuoteLine[] = tentLines.map((line) => ({
    ...line,
    quantity,
    amount: line.unitAmount * quantity,
  }));

  for (const addonId of asList(request.options.addons)) {
    const addon = catalog.addons[addonId];
    if (!addon) continue;
    lines.push({
      code: `addon.${addonId}`,
      kind: 'addon',
      label: addon.title,
      unitAmount: addon.price,
      quantity,
      amount: addon.price * quantity,
    });
  }

  const tier = volumeTierFor(catalog, quantity);
  if (tier) {
    const unitDiscount = -Math.round((unitPrice * tier.percentOff) / 100);
    lines.push({
      code: 'discount.volume',
      kind: 'discount',
      label: `Volume discount (${tier.percentOff}%)`,
      detail: `${quantity} tents`,
      unitAmount: unitDiscount,
      quantity,
      amount: unitDiscount * quantity,
    });
  }

  const subtotal = sum(lines.filter((line) => line.kind !== 'discount').map((line) => line.amount));
  const discountTotal = sum(lines.filter((line) => line.kind === 'discount').map((line) => line.amount));
  const { panelFees, extraElement } = catalog.customization;

  return {
    quoteId,
    productId: catalog.productId,
    currency: catalog.currency,
    quantity,
    lines,
    unitPrice,
    subtotal,
    discountTotal,
    total: subtotal + discountTotal,
    optionDeltas: optionDeltas(catalog, request, unitPrice),
    rateCard: [
      ...Object.values(panelFees).map((fee) => ({
        code: fee.code,
        label: fee.label,
        unitAmount: fee.amount,
      })),
      { code: extraElement.code, label: extraElement.label, unitAmount: extraElement.amount },
    ],
    cartLines: cartLines(catalog, request, variant, unitPrice),
    expiresAt: new Date(now.getTime() + catalog.quoteTtlMinutes * 60_000).toISOString(),
  };
}
