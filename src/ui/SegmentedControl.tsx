import type { ReactNode } from 'react';
import { cn } from '@/ui/cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  /** Accessible name of the group, e.g. "View mode". */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  /** 'muted' sits in a toolbar; 'floating' is opaque enough to overlay the 3D/2D stage. */
  variant?: 'muted' | 'floating';
  className?: string;
}

const VARIANTS = {
  muted: 'bg-canvas ring-1 ring-line ring-inset',
  floating: 'bg-surface/90 shadow-panel ring-1 ring-line backdrop-blur',
} as const;

/** A row of mutually exclusive toggle buttons (aria-pressed), e.g. Split / 3D / 2D. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
  variant = 'muted',
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex items-center gap-0.5 rounded-lg p-0.5', VARIANTS[variant], className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors',
              'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-1',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
              active ? 'bg-surface text-ink ring-line shadow-xs ring-1' : 'text-ink-muted hover:text-ink',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
