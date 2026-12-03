import { ChevronDown } from 'lucide-react';
import { useId, type CSSProperties } from 'react';
import { cn } from '@/ui/cn';
import { controlClass, fieldLabelClass } from '@/ui/form/styles';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
  /** Per-option style, e.g. a font rendered in its own typeface. */
  style?: CSSProperties;
}

export interface SelectFieldProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
  /** Style of the closed control, e.g. the selected font. */
  controlStyle?: CSSProperties;
}

/** Native select (best keyboard, screen-reader and mobile support) with typed values. */
export function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
  disabled,
  className,
  controlStyle,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn(fieldLabelClass, hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={String(value)}
          disabled={disabled}
          style={controlStyle}
          className={cn(controlClass, 'cursor-pointer appearance-none pr-8')}
          onChange={(event) => {
            const option = options.find((candidate) => String(candidate.value) === event.target.value);
            if (option) onChange(option.value);
          }}
        >
          {options.map((option) => (
            <option key={String(option.value)} value={String(option.value)} style={option.style}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="text-ink-subtle pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2"
        />
      </div>
    </div>
  );
}
