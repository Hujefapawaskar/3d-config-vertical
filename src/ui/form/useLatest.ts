import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * A ref that always holds the latest value. Native listeners registered once (window
 * pointer events, an input's `change` event) read it, so they never call stale props.
 */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
