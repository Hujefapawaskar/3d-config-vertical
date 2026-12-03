import { useId, type ComponentProps } from 'react';
import { cn } from '@/ui/cn';
import { controlSurfaceClass, fieldLabelClass } from '@/ui/form/styles';

export interface TextAreaFieldProps extends Omit<ComponentProps<'textarea'>, 'id'> {
  label: string;
  hint?: string;
  /** Validation message; marks the field invalid while set. */
  error?: string;
}

/** Labelled multi-line text input that grows with its content (up to a few lines). */
export function TextAreaField({ label, hint, error, className, ...textareaProps }: TextAreaFieldProps) {
  const id = useId();
  const messageId = useId();
  const message = error ?? hint;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={fieldLabelClass}>
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          controlSurfaceClass,
          'field-sizing-content max-h-40 min-h-16 resize-none px-2.5 py-2 leading-snug',
        )}
        {...textareaProps}
      />
      {message && (
        <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-ink-subtle')}>
          {message}
        </p>
      )}
    </div>
  );
}
