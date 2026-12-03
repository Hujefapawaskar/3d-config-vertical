import { useId, type ReactNode } from 'react';
import { cn } from '@/ui/cn';
import { fieldLabelClass } from '@/ui/form/styles';
import { useGesture, type LiveEditProps } from '@/ui/form/useGesture';

/** Keys that change a native range input. */
const VALUE_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
]);

export interface SliderFieldProps extends LiveEditProps<number> {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Live value; always called inside a gesture (pointer drag, held key or a one-off change). */
  onLiveChange: (value: number) => void;
  /** Text of the current value, shown next to the label and announced by screen readers. */
  formatValue?: (value: number) => string;
  /** Hides the value text, e.g. when an exact-value input sits next to the slider. */
  hideValue?: boolean;
  /** Extra controls at the end of the label row (quick-pick buttons). */
  labelAccessory?: ReactNode;
  /** Content after the slider, e.g. a NumberField for exact values. */
  children?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Native range slider (keyboard and assistive-tech support for free). A drag – or a held
 * arrow key – is one gesture, so the caller can make it a single undo step.
 */
export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  onLiveChange,
  onGestureStart,
  onGestureEnd,
  formatValue = String,
  hideValue = false,
  labelAccessory,
  children,
  disabled,
  className,
}: SliderFieldProps) {
  const id = useId();
  const gesture = useGesture({ onGestureStart, onGestureEnd });

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <label htmlFor={id} className={fieldLabelClass}>
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {!hideValue && <span className="text-ink text-xs tabular-nums">{formatValue(value)}</span>}
          {labelAccessory}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={formatValue(value)}
          className="accent-accent h-5 min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          onPointerDown={gesture.startPointer}
          onKeyDown={(event) => {
            if (VALUE_KEYS.has(event.key)) gesture.start();
          }}
          onKeyUp={gesture.end}
          onBlur={gesture.end}
          onChange={(event) => {
            const next = Number(event.target.value);
            gesture.run(() => onLiveChange(next));
          }}
        />
        {children}
      </div>
    </div>
  );
}
