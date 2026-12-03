import { useRef, type KeyboardEvent } from 'react';

const ARROW_STEPS = new Map([
  ['ArrowRight', 1],
  ['ArrowDown', 1],
  ['ArrowLeft', -1],
  ['ArrowUp', -1],
]);

/**
 * Keyboard model of a radio group (WAI-ARIA APG): a single tab stop on the checked item,
 * and arrow keys / Home / End move focus and selection together.
 *
 * Returns a function producing the props of the item at `index`.
 */
export function useRadioGroup(count: number, checkedIndex: number, onSelect: (index: number) => void) {
  const items = useRef<Array<HTMLElement | null>>([]);
  const tabStop = checkedIndex >= 0 ? checkedIndex : 0;

  const targetIndex = (index: number, key: string): number | null => {
    const step = ARROW_STEPS.get(key);
    if (step !== undefined) return (index + step + count) % count;
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    return null;
  };

  return (index: number) => ({
    ref: (element: HTMLElement | null) => {
      items.current[index] = element;
    },
    role: 'radio' as const,
    'aria-checked': index === checkedIndex,
    tabIndex: index === tabStop ? 0 : -1,
    onClick: () => onSelect(index),
    onKeyDown: (event: KeyboardEvent) => {
      const next = targetIndex(index, event.key);
      if (next === null) return;
      event.preventDefault();
      items.current[next]?.focus();
      onSelect(next);
    },
  });
}
