import { Minus, Plus } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { useConfigurator, useConfiguratorActions } from '@/core/store/hooks';
import { VolumeDiscountNote } from '@/features/options/VolumeDiscountNote';
import { IconButton } from '@/ui/Button';

/** Same bounds as the store's setQuantity and the pricing contract. */
const MIN_QUANTITY = 1;
const MAX_QUANTITY = 999;

/**
 * Quantity stepper (− / number / +) with the quote's discount line. Buttons and arrow keys
 * commit at once (one undo step each); typed values commit on Enter or blur, so typing
 * "12" is a single change rather than two.
 */
export function QuantityField({ className }: { className?: string }) {
  const quantity = useConfigurator((state) => state.configuration.quantity);
  const actions = useConfiguratorActions();
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();

  const commitDraft = () => {
    if (draft === null) return;
    const typed = Number.parseInt(draft, 10);
    if (Number.isFinite(typed)) actions.setQuantity(typed);
    setDraft(null);
  };

  const stepBy = (delta: number) => {
    setDraft(null);
    actions.setQuantity(quantity + delta);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      commitDraft();
    } else if (event.key === 'Escape') {
      setDraft(null);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      stepBy(event.key === 'ArrowUp' ? 1 : -1);
    }
  };

  return (
    <div className={className}>
      <h3 id={`${id}-heading`} className="text-ink text-sm font-semibold">
        Quantity
      </h3>
      <div className="border-line bg-surface mt-3 inline-flex items-center rounded-xl border shadow-xs">
        <IconButton label="Decrease quantity" disabled={quantity <= MIN_QUANTITY} onClick={() => stepBy(-1)}>
          <Minus aria-hidden="true" className="size-4" />
        </IconButton>
        <input
          type="number"
          inputMode="numeric"
          min={MIN_QUANTITY}
          max={MAX_QUANTITY}
          step={1}
          value={draft ?? String(quantity)}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitDraft}
          onKeyDown={onKeyDown}
          aria-labelledby={`${id}-heading`}
          className={
            'border-line text-ink h-10 w-16 border-x bg-transparent text-center text-base font-semibold tabular-nums ' +
            'focus-visible:outline-accent [appearance:textfield] focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
            '[&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
          }
        />
        <IconButton label="Increase quantity" disabled={quantity >= MAX_QUANTITY} onClick={() => stepBy(1)}>
          <Plus aria-hidden="true" className="size-4" />
        </IconButton>
      </div>
      <VolumeDiscountNote />
    </div>
  );
}
