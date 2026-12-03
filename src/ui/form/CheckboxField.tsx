import { useId, type ReactNode } from 'react';
import { cn } from '@/ui/cn';

export interface CheckboxFieldProps {
  label: ReactNode;
  description?: ReactNode;
  /** Leading visual between the box and the label, e.g. a thumbnail. */
  media?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** 'card' draws a bordered tile that highlights while checked. */
  variant?: 'plain' | 'card';
  disabled?: boolean;
  className?: string;
}

/** Native checkbox whose whole label (media and description included) is clickable. */
export function CheckboxField({
  label,
  description,
  media,
  checked,
  onChange,
  variant = 'plain',
  disabled,
  className,
}: CheckboxFieldProps) {
  const descriptionId = useId();
  return (
    <label
      className={cn(
        'flex min-w-0 cursor-pointer items-center gap-2.5',
        variant === 'card' &&
          'border-line bg-surface hover:bg-canvas has-checked:border-accent/50 has-checked:bg-accent-soft rounded-lg border p-2 transition-colors',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-describedby={description ? descriptionId : undefined}
        className="accent-accent size-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
        onChange={(event) => onChange(event.target.checked)}
      />
      {media}
      <span className="flex min-w-0 flex-col">
        <span className="text-ink truncate text-sm">{label}</span>
        {description && (
          <span id={descriptionId} className="text-ink-muted text-xs">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
