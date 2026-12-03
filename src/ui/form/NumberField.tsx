import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '@/ui/cn';
import { controlClass, fieldLabelClass } from '@/ui/form/styles';
import { useGesture, type LiveEditProps } from '@/ui/form/useGesture';

/** Horizontal pointer travel per step while scrubbing (Shift scrubs ten times faster). */
const PX_PER_STEP = 2;
/** Travel before a press on the label becomes a scrub; a plain click still focuses the input. */
const SCRUB_THRESHOLD_PX = 3;

const STEP_KEYS: Partial<Record<string, 1 | -1>> = { ArrowUp: 1, ArrowDown: -1 };

export interface NumberFieldProps extends LiveEditProps<number> {
  label: string;
  value: number;
  /**
   * A typed value (Enter / blur), or an arrow-key step when there is no `onLiveChange`.
   * Omit it for a read-only field.
   */
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  /** Arrow-key and scrub increment; Shift multiplies it by ten. */
  step?: number;
  /** Decimals shown and committed. */
  precision?: number;
  /** Unit shown inside the field, e.g. "in", "cm" or "°". */
  suffix?: string;
  hideLabel?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
}

interface ScrubState {
  pointerId: number;
  startX: number;
  startValue: number;
  moved: boolean;
  last: number;
}

/**
 * Numeric input for design tools. Typed values are committed once (Enter or blur; Escape
 * reverts). With `onLiveChange`, dragging the label sideways scrubs the value and held
 * ↑/↓ keys step it live – each as ONE gesture, so the caller can make it one undo step.
 */
export function NumberField({
  label,
  value,
  onChange,
  onLiveChange,
  onGestureStart,
  onGestureEnd,
  min = -Infinity,
  max = Infinity,
  step = 1,
  precision = 0,
  suffix,
  hideLabel = false,
  disabled = false,
  readOnly = false,
  className,
}: NumberFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const gesture = useGesture({ onGestureStart, onGestureEnd });
  const scrub = useRef<ScrubState | null>(null);
  const suppressLabelClick = useRef(false);

  const current = roundTo(value, precision);
  const normalize = (raw: number) => clamp(roundTo(raw, precision), min, max);
  const scrubbable = Boolean(onLiveChange) && !disabled && !readOnly && !hideLabel;

  const commit = (next: number) => {
    if (next !== current) onChange?.(next);
  };

  const commitDraft = () => {
    if (draft === null) return;
    setDraft(null);
    const parsed = parseNumber(draft);
    if (parsed !== null) commit(normalize(parsed));
  };

  const stepBy = (direction: 1 | -1, large: boolean) => {
    const base = (draft === null ? null : parseNumber(draft)) ?? value;
    const next = normalize(base + direction * step * (large ? 10 : 1));
    setDraft(null);
    if (!onLiveChange) {
      commit(next);
      return;
    }
    gesture.start();
    if (next !== current) onLiveChange(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction = STEP_KEYS[event.key];
    if (direction && !readOnly) {
      event.preventDefault();
      stepBy(direction, event.shiftKey);
    } else if (event.key === 'Enter') {
      commitDraft();
    } else if (event.key === 'Escape' && draft !== null) {
      event.stopPropagation(); // reverting the field must not also trigger app shortcuts
      setDraft(null);
    }
  };

  const onScrubStart = (event: PointerEvent<HTMLLabelElement>) => {
    suppressLabelClick.current = false;
    // `:disabled` also covers a disabled ancestor <fieldset> (e.g. a locked element).
    if (event.button !== 0 || !scrubbable || inputRef.current?.matches(':disabled')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrub.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startValue: value,
      moved: false,
      last: current,
    };
  };

  const onScrubMove = (event: PointerEvent<HTMLLabelElement>) => {
    const state = scrub.current;
    if (!state || state.pointerId !== event.pointerId || !onLiveChange) return;
    const dx = event.clientX - state.startX;
    if (!state.moved) {
      if (Math.abs(dx) < SCRUB_THRESHOLD_PX) return;
      state.moved = true;
      setDraft(null);
      gesture.start();
    }
    const steps = Math.round(dx / PX_PER_STEP) * (event.shiftKey ? 10 : 1);
    const next = normalize(state.startValue + steps * step);
    if (next === state.last) return;
    state.last = next;
    onLiveChange(next);
  };

  const onScrubEnd = () => {
    const state = scrub.current;
    scrub.current = null;
    if (!state?.moved) return;
    suppressLabelClick.current = true; // releasing after a scrub must not focus the input
    gesture.end();
  };

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label
        htmlFor={id}
        title={scrubbable ? 'Drag sideways to adjust' : undefined}
        className={cn(
          fieldLabelClass,
          'w-fit',
          hideLabel && 'sr-only',
          scrubbable && 'cursor-ew-resize touch-none select-none',
        )}
        onPointerDown={onScrubStart}
        onPointerMove={onScrubMove}
        onPointerUp={onScrubEnd}
        onPointerCancel={onScrubEnd}
        onClick={(event) => {
          if (!suppressLabelClick.current) return;
          suppressLabelClick.current = false;
          event.preventDefault();
        }}
      >
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          role="spinbutton"
          aria-valuenow={current}
          aria-valuemin={Number.isFinite(min) ? min : undefined}
          aria-valuemax={Number.isFinite(max) ? max : undefined}
          aria-valuetext={suffix ? `${formatNumber(current, precision)} ${suffix}` : undefined}
          disabled={disabled}
          readOnly={readOnly}
          value={draft ?? formatNumber(current, precision)}
          className={cn(controlClass, 'tabular-nums', suffix && 'pr-9')}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            commitDraft();
            gesture.end();
          }}
          onKeyDown={onKeyDown}
          onKeyUp={(event) => {
            if (STEP_KEYS[event.key]) gesture.end();
          }}
        />
        {suffix && (
          <span
            aria-hidden
            className="text-ink-subtle pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs"
          >
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function roundTo(value: number, precision: number): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Accepts "12.5", "12,5" and values typed with their unit ("12.5 in"). */
function parseNumber(text: string): number | null {
  const parsed = Number.parseFloat(text.trim().replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Fixed decimals without a "-0.0" for values that round to zero. */
function formatNumber(value: number, precision: number): string {
  const rounded = roundTo(value, precision);
  return (rounded === 0 ? 0 : rounded).toFixed(precision);
}
