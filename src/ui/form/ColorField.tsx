import { Pipette } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { normalizeHex, readableTextColor } from '@/lib/color';
import { cn } from '@/ui/cn';
import { controlClass, fieldLabelClass } from '@/ui/form/styles';
import { useGesture, type LiveEditProps } from '@/ui/form/useGesture';
import { useLatest } from '@/ui/form/useLatest';

export interface ColorFieldProps extends LiveEditProps<string> {
  label: string;
  value: string;
  /** A committed colour: a valid hex was entered, or the native picker was closed. */
  onChange: (color: string) => void;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Custom colour: the native colour picker plus a hex input validated with normalizeHex.
 *
 * With `onLiveChange`, dragging inside the open picker streams live colours as one gesture
 * that ends when the picker closes. Without it, the colour is previewed in the field and
 * committed once, when the picker closes.
 */
export function ColorField({
  label,
  value,
  onChange,
  onLiveChange,
  onGestureStart,
  onGestureEnd,
  hideLabel = false,
  disabled,
  className,
}: ColorFieldProps) {
  const hexId = useId();
  const errorId = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const gesture = useGesture({ onGestureStart, onGestureEnd });

  const shown = normalizeHex(preview ?? value) ?? '#000000';

  const commit = (color: string) => {
    if (color !== normalizeHex(value)) onChange(color);
  };

  /** The picker closed (or lost focus): end the live gesture or commit the preview. */
  const finishPicking = () => {
    if (preview === null) return;
    setPreview(null);
    if (onLiveChange) gesture.end();
    else commit(preview);
  };
  const finishPickingRef = useLatest(finishPicking);

  // React's onChange is the native `input` event; the native `change` event is the one
  // that marks the picker closing.
  useEffect(() => {
    const picker = pickerRef.current;
    if (!picker) return;
    const onClose = () => finishPickingRef.current();
    picker.addEventListener('change', onClose);
    return () => picker.removeEventListener('change', onClose);
  }, [finishPickingRef]);

  const commitDraft = ({ revertInvalid }: { revertInvalid: boolean }) => {
    if (draft === null) return;
    const color = normalizeHex(draft);
    if (!color && !revertInvalid) {
      setInvalid(true);
      return;
    }
    setDraft(null);
    setInvalid(false);
    if (color) commit(color);
  };

  const onHexKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft({ revertInvalid: false });
    } else if (event.key === 'Escape' && draft !== null) {
      event.stopPropagation(); // reverting the field must not also trigger app shortcuts
      setDraft(null);
      setInvalid(false);
    }
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={hexId} className={cn(fieldLabelClass, hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'relative grid size-9 shrink-0 place-items-center rounded-lg shadow-[inset_0_0_0_1px_rgb(15_23_42/0.14)]',
            'has-focus-visible:outline-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
            disabled && 'opacity-50',
          )}
          style={{ backgroundColor: shown }}
        >
          <Pipette aria-hidden className="size-4" style={{ color: readableTextColor(shown) }} />
          <input
            ref={pickerRef}
            type="color"
            value={shown}
            disabled={disabled}
            aria-label={`${label}: open colour picker`}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            onChange={(event) => {
              const color = event.target.value;
              setPreview(color);
              if (!onLiveChange) return;
              gesture.start();
              onLiveChange(color);
            }}
            onBlur={() => finishPicking()}
          />
        </span>
        <input
          id={hexId}
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={7}
          disabled={disabled}
          value={draft ?? shown.toUpperCase()}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          className={cn(controlClass, 'font-mono uppercase')}
          onChange={(event) => {
            setDraft(event.target.value);
            if (invalid && normalizeHex(event.target.value)) setInvalid(false);
          }}
          onBlur={() => commitDraft({ revertInvalid: true })}
          onKeyDown={onHexKeyDown}
        />
      </div>
      {invalid && (
        <p id={errorId} className="text-danger text-xs">
          Enter a hex colour such as #1D4ED8.
        </p>
      )}
    </div>
  );
}
