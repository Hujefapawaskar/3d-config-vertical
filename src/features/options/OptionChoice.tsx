import { useId } from 'react';
import type { OptionGroup, OptionValue } from '@/core/model/product';
import { ChoiceIndicator } from '@/features/options/ChoiceIndicator';
import { OptionPriceHint } from '@/features/options/OptionPriceHint';
import { Badge } from '@/ui/Badge';
import { cn } from '@/ui/cn';

export interface OptionChoiceProps {
  group: OptionGroup;
  value: OptionValue;
  /** Shared `name` of the group's inputs (radio groups need it for arrow-key navigation). */
  name: string;
  checked: boolean;
  onSelect: (valueId: string) => void;
  /** 'card': a separate tile. 'row': a row inside a bordered list. */
  variant: 'card' | 'row';
}

const VARIANTS = {
  card: {
    base: 'rounded-xl border p-3.5 has-[:focus-visible]:outline-offset-2',
    idle: 'border-line bg-surface hover:border-line-strong',
    checked: 'border-accent bg-accent-soft/60 ring-1 ring-accent',
  },
  row: {
    base: 'px-3.5 py-3 has-[:focus-visible]:-outline-offset-2',
    idle: 'bg-surface hover:bg-canvas',
    checked: 'bg-accent-soft/60',
  },
} as const;

/**
 * One selectable option value: a native radio/checkbox (visually hidden, so keyboard and
 * screen-reader behaviour are the browser's) wrapped in a label styled as a card or row.
 */
export function OptionChoice({ group, value, name, checked, onSelect, variant }: OptionChoiceProps) {
  const id = useId();
  const styles = VARIANTS[variant];
  const multiple = group.selection === 'multi';
  const describedBy = [value.description && `${id}-description`, `${id}-price`].filter(Boolean).join(' ');

  return (
    <label
      className={cn(
        'relative flex cursor-pointer items-start gap-3 transition-colors',
        'has-[:focus-visible]:outline-accent has-[:focus-visible]:outline-2',
        styles.base,
        checked ? styles.checked : styles.idle,
      )}
    >
      <input
        type={multiple ? 'checkbox' : 'radio'}
        name={name}
        value={value.id}
        checked={checked}
        onChange={() => onSelect(value.id)}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy}
        className="sr-only"
      />
      <ChoiceIndicator shape={multiple ? 'square' : 'circle'} checked={checked} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span id={`${id}-label`} className="text-ink text-sm font-semibold">
            {value.label}
          </span>
          {value.badge && <Badge>{value.badge}</Badge>}
        </span>
        {value.description && (
          <span id={`${id}-description`} className="text-ink-muted mt-0.5 block text-xs">
            {value.description}
          </span>
        )}
      </span>
      <OptionPriceHint
        id={`${id}-price`}
        group={group}
        valueId={value.id}
        selected={checked}
        className="shrink-0 text-sm font-medium"
      />
    </label>
  );
}
