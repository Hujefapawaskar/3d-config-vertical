/**
 * Roving-focus navigation shared by composite widgets (tabs, menus): the index reached
 * from `index` by an arrow, Home or End key in a list of `count` items, wrapping around
 * at the ends. Returns null for any other key.
 */
export function navigationTarget(
  key: string,
  index: number,
  count: number,
  orientation: 'horizontal' | 'vertical',
): number | null {
  const [previousKey, nextKey] =
    orientation === 'horizontal' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  switch (key) {
    case nextKey:
      return (index + 1) % count;
    case previousKey:
      return (index - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
