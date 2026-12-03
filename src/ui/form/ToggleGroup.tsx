import { useId, type ReactNode } from 'react';
import { cn } from '@/ui/cn';
import { fieldLabelClass, focusRingClass } from '@/ui/form/styles';
import { useRadioGroup } from '@/ui/form/useRadioGroup';

export interface ToggleOption<T extends string | number> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface ToggleGroupProps<T extends string | number> {
  label: string;
  options: readonly ToggleOption<T>[];
  value: T;
  /** Called only when a different option is chosen. */
  onChange: (value: T) => void;
  /** Shows icons only; the option labels become accessible names and tooltips. */
  iconOnly?: boolean;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Segmented single choice (alignment, units…) with radio-group semantics. */
export function ToggleGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  iconOnly = false,
  hideLabel = false,
  disabled,
  className,
}: ToggleGroupProps<T>) {
  const labelId = useId();
  const checkedIndex = options.findIndex((option) => option.value === value);
  const itemProps = useRadioGroup(options.length, checkedIndex, (index) => {
    if (index !== checkedIndex) onChange(options[index].value);
  });

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={labelId} className={cn(fieldLabelClass, hideLabel && 'sr-only')}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="border-line bg-canvas flex w-fit rounded-lg border p-0.5"
      >
        {options.map((option, index) => (
          <button
            key={String(option.value)}
            type="button"
            disabled={disabled}
            aria-label={iconOnly ? option.label : undefined}
            title={iconOnly ? option.label : undefined}
            className={cn(
              'inline-flex h-7 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium',
              'transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              focusRingClass,
              index === checkedIndex ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink',
            )}
            {...itemProps(index)}
          >
            {option.icon}
            {!iconOnly && option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
