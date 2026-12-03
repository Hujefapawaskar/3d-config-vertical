import { useCallback, useEffect, useRef } from 'react';
import { useLatest } from '@/ui/form/useLatest';

/** A pause this long ends a burst of typing. */
const IDLE_MS = 800;

interface TypingGesture {
  /** Marks a keystroke: starts a gesture if none is running and restarts the idle timer. */
  touch: () => void;
  /** Ends the running gesture (on blur), if any. */
  end: () => void;
}

/**
 * Typing as gestures: every keystroke updates the 2D/3D preview live, while a burst of
 * typing – until a pause, a blur or a press anywhere – is ONE undo step. Ending on any
 * pointer press guarantees a drag on the canvas or the model never starts inside it.
 */
export function useTypingGesture({
  onGestureStart,
  onGestureEnd,
}: {
  onGestureStart: () => void;
  onGestureEnd: () => void;
}): TypingGesture {
  const callbacks = useLatest({ onGestureStart, onGestureEnd });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const active = useRef(false);

  const end = useCallback(() => {
    clearTimeout(timer.current);
    if (!active.current) return;
    active.current = false;
    document.removeEventListener('pointerdown', end, true);
    callbacks.current.onGestureEnd();
  }, [callbacks]);

  const touch = useCallback(() => {
    if (!active.current) {
      active.current = true;
      // Capture phase: runs before the pressed control or canvas starts its own gesture.
      document.addEventListener('pointerdown', end, true);
      callbacks.current.onGestureStart();
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(end, IDLE_MS);
  }, [callbacks, end]);

  // A gesture never outlives the field (e.g. the element is deselected mid-burst).
  useEffect(() => end, [end]);

  return { touch, end };
}
