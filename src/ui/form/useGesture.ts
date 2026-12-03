import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatest } from '@/ui/form/useLatest';

/**
 * Continuous edits – dragging a slider, scrubbing a number, an open colour picker.
 *
 * Every `onLiveChange` call happens between `onGestureStart` and `onGestureEnd`, so a
 * caller can record the whole gesture as ONE undo step (begin → transient updates → end)
 * instead of one step per intermediate value.
 */
export interface LiveEditProps<T> {
  onLiveChange?: (value: T) => void;
  onGestureStart?: () => void;
  onGestureEnd?: () => void;
}

export interface Gesture {
  /** Starts the gesture; no-op while one is running. */
  start: () => void;
  /** Starts a gesture that ends when the pointer is released anywhere on the page. */
  startPointer: () => void;
  /** Ends the gesture; no-op when none is running. */
  end: () => void;
  /** Runs `change` inside a gesture – a one-off gesture when none is running (e.g. assistive tech). */
  run: (change: () => void) => void;
}

export function useGesture({
  onGestureStart,
  onGestureEnd,
}: Pick<LiveEditProps<unknown>, 'onGestureStart' | 'onGestureEnd'>): Gesture {
  // Latest callbacks: window listeners registered mid-gesture must never call stale ones.
  const callbacks = useLatest({ onGestureStart, onGestureEnd });
  const active = useRef(false);
  const stopListening = useRef<(() => void) | null>(null);

  const end = useCallback(() => {
    stopListening.current?.();
    stopListening.current = null;
    if (!active.current) return;
    active.current = false;
    callbacks.current.onGestureEnd?.();
  }, [callbacks]);

  const start = useCallback(() => {
    if (active.current) return;
    active.current = true;
    callbacks.current.onGestureStart?.();
  }, [callbacks]);

  const startPointer = useCallback(() => {
    start();
    if (stopListening.current) return;
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stopListening.current = () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [start, end]);

  const run = useCallback(
    (change: () => void) => {
      const oneOff = !active.current;
      start();
      change();
      if (oneOff) end();
    },
    [start, end],
  );

  // A gesture never outlives its control (e.g. the element was deleted mid-drag).
  useEffect(() => end, [end]);

  return useMemo(() => ({ start, startPointer, end, run }), [start, startPointer, end, run]);
}
