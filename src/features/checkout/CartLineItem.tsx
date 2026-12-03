import { ChevronDown, ExternalLink, EyeOff, Trash2 } from 'lucide-react';
import { Fragment } from 'react';
import { formatMoney } from '@/lib/money';
import type { MockCartLine } from '@/services/commerce/adapters';
import { Button } from '@/ui/Button';
import { cn } from '@/ui/cn';

type Property = [key: string, value: string];

/** Link texts for property values that are long, opaque URLs. */
const LINK_LABELS: Record<string, string> = { _production_pdf: 'Open production PDF' };

const isLink = (value: string) => /^(https?:|blob:)/.test(value);

interface CartLineItemProps {
  line: MockCartLine;
  currency: string;
  onRemove: (lineKey: string) => void;
}

/**
 * A cart line as Shopify stores it: properties starting with "_" are hidden from customers
 * by Shopify themes but stay on the order for production (configuration id, quote, proof).
 */
export function CartLineItem({ line, currency, onRemove }: CartLineItemProps) {
  const properties = Object.entries(line.properties);
  const visible = properties.filter(([key]) => !key.startsWith('_'));
  const hidden = properties.filter(([key]) => key.startsWith('_'));

  return (
    <li className="space-y-3 px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-ink min-w-0 text-sm font-medium">{line.title}</p>
        <p className="font-display shrink-0 text-sm font-semibold tabular-nums">
          {formatMoney(line.unitAmount * line.quantity, currency)}
        </p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-ink-muted text-xs tabular-nums">
          {formatMoney(line.unitAmount, currency)} × {line.quantity}
        </p>
        {line.role === 'customization-fee' ? (
          <p className="text-ink-subtle text-xs">Removed with its tent</p>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="-my-1 -mr-2"
            icon={<Trash2 className="size-3.5" />}
            aria-label={`Remove ${line.title}`}
            onClick={() => onRemove(line.key)}
          >
            Remove
          </Button>
        )}
      </div>
      {visible.length > 0 && <PropertyList properties={visible} />}
      {hidden.length > 0 && (
        <details className="group border-line rounded-lg border">
          <summary className="text-ink-muted hover:text-ink flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-medium [&::-webkit-details-marker]:hidden">
            <EyeOff className="size-3.5" />
            Order data (hidden from customers)
            <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
          </summary>
          <PropertyList properties={hidden} className="border-line border-t px-3 py-2 font-mono" />
        </details>
      )}
    </li>
  );
}

function PropertyList({ properties, className }: { properties: Property[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs', className)}>
      {properties.map(([key, value]) => (
        <Fragment key={key}>
          <dt className="text-ink-muted">{key}</dt>
          <dd className="text-ink min-w-0 break-words">
            {isLink(value) ? (
              <a
                href={value}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent inline-flex max-w-full items-center gap-1 font-medium hover:underline"
              >
                {/* A label wraps on narrow screens; a bare URL is shortened instead. */}
                <span className={LINK_LABELS[key] ? undefined : 'truncate'}>{LINK_LABELS[key] ?? value}</span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
            ) : (
              value
            )}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}
