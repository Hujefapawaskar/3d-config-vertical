import { Braces, Check, ChevronDown } from 'lucide-react';
import { useMemo } from 'react';
import { CartLineItem } from '@/features/checkout/CartLineItem';
import { formatMoney } from '@/lib/money';
import type { MockCartAdd } from '@/services/commerce/adapters';
import type { ShopifyAjaxAddPayload } from '@/services/commerce/types';
import { cn } from '@/ui/cn';

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

interface CartEntryProps {
  add: MockCartAdd;
  /** Marks the add that opened the drawer. */
  justAdded: boolean;
  onRemoveLine: (lineKey: string) => void;
}

/** One add to cart: the configured tent with its fee and add-on lines, and the request that added them. */
export function CartEntry({ add, justAdded, onRemoveLine }: CartEntryProps) {
  return (
    <li
      data-cart-entry
      className={cn(
        'bg-surface overflow-hidden rounded-xl border',
        justAdded ? 'border-success/50' : 'border-line',
      )}
    >
      <div
        className={cn(
          'text-ink-muted flex items-center justify-between gap-3 border-b px-4 py-2 text-xs',
          justAdded ? 'border-success/30 bg-success/5' : 'border-line bg-canvas',
        )}
      >
        <span className="min-w-0 truncate">
          Design <code className="text-ink font-mono">{add.configurationId}</code>
        </span>
        {justAdded ? (
          <span className="text-success inline-flex shrink-0 items-center gap-1 font-semibold">
            <Check className="size-3.5" strokeWidth={3} />
            Just added
          </span>
        ) : (
          <time dateTime={add.addedAt} className="shrink-0">
            {timeFormat.format(new Date(add.addedAt))}
          </time>
        )}
      </div>
      <ul className="divide-line divide-y">
        {add.lines.map((line) => (
          <CartLineItem key={line.key} line={line} currency={add.currency} onRemove={onRemoveLine} />
        ))}
      </ul>
      <div className="border-line flex items-baseline justify-between gap-3 border-t px-4 py-2.5 text-sm">
        <span className="text-ink-muted">Quoted price for this design</span>
        <span className="font-display font-semibold tabular-nums">
          {formatMoney(add.quotedTotal, add.currency)}
        </span>
      </div>
      <PayloadDetails payload={add.payload} />
    </li>
  );
}

/** The exact body a storefront would POST to Shopify's /cart/add.js for this add. */
function PayloadDetails({ payload }: { payload: ShopifyAjaxAddPayload }) {
  const json = useMemo(() => JSON.stringify(payload, null, 2), [payload]);
  return (
    <details className="group border-line border-t">
      <summary className="text-ink-muted hover:text-ink flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-xs font-medium [&::-webkit-details-marker]:hidden">
        <Braces className="size-4" />
        Shopify /cart/add.js payload
        <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
      </summary>
      <pre className="bg-ink mx-4 mb-4 max-h-72 overflow-auto rounded-lg p-3 font-mono text-[11px] leading-relaxed text-white/90">
        {json}
      </pre>
    </details>
  );
}
