import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/ui/cn';
import { Spinner } from '@/ui/Spinner';

/**
 * Shared button. Variants:
 *  - primary    main call to action (Add to cart)
 *  - secondary  bordered neutral action
 *  - ghost      toolbar / low-emphasis action
 *  - danger     destructive action
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  icon?: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white shadow-sm hover:bg-accent-strong disabled:bg-accent/50',
  secondary: 'border border-line bg-surface text-ink shadow-xs hover:bg-canvas disabled:text-ink-subtle',
  ghost: 'text-ink-muted hover:bg-ink/5 hover:text-ink disabled:text-ink-subtle',
  danger: 'border border-danger/30 bg-surface text-danger hover:bg-danger/5 disabled:opacity-50',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-md px-2.5 text-xs',
  md: 'h-10 gap-2 rounded-lg px-3.5 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-base',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors select-none',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="size-4" /> : icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ComponentProps<'button'> {
  /** Accessible name (also shown as a tooltip). */
  label: string;
  size?: 'sm' | 'md';
  active?: boolean;
}

/** Square icon-only button with an accessible label. */
export function IconButton({
  label,
  size = 'md',
  active = false,
  className,
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg transition-colors',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'size-8' : 'size-10',
        active ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-ink/5 hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
