import { Check } from 'lucide-react';
import { useId } from 'react';
import type { OptionGroup, OptionValue } from '@/core/model/product';
import { OptionPriceHint } from '@/features/options/OptionPriceHint';
import { readableTextColor } from '@/lib/color';
import { cn } from '@/ui/cn';

interface SwatchChoiceProps {
  group: OptionGroup;
  value: OptionValue;
  name: string;
  checked: boolean;
  onSelect: (valueId: string) => void;
}

const FALLBACK_SWATCH = '#ffffff';

/** A round colour swatch backed by a native radio input, with its quoted price hint underneath. */
export function SwatchChoice({ group, value, name, checked, onSelect }: SwatchChoiceProps) {
  const id = useId();
  const color = value.swatch ?? FALLBACK_SWATCH;

  return (
    <label className="group flex w-16 cursor-pointer flex-col items-center gap-1.5" title={value.label}>
      <input
        type="radio"
        name={name}
        value={value.id}
        checked={checked}
        onChange={() => onSelect(value.id)}
        aria-label={value.label}
        aria-describedby={`${id}-price`}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        style={{ backgroundColor: color }}
        className={cn(
          'border-ink/15 grid size-11 place-items-center rounded-full border shadow-inner transition-shadow',
          'peer-focus-visible:outline-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4',
          checked
            ? 'ring-accent ring-offset-surface ring-2 ring-offset-2'
            : 'group-hover:ring-line-strong group-hover:ring-offset-surface group-hover:ring-2 group-hover:ring-offset-2',
        )}
      >
        {checked && (
          <Check className="size-5" strokeWidth={2.5} style={{ color: readableTextColor(color) }} />
        )}
      </span>
      <OptionPriceHint
        id={`${id}-price`}
        group={group}
        valueId={value.id}
        selected={checked}
        className="min-h-4 text-xs leading-4"
      />
    </label>
  );
}
