import { useLayoutEffect, useState } from 'react';
import type { Size2 } from '@/core/model/product';

/** Content-box size of an element (whole CSS pixels), or null while it is hidden or unmeasured. */
export function useElementSize(element: HTMLElement | null): Size2 | null {
  const [size, setSize] = useState<Size2 | null>(null);

  useLayoutEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      const height = Math.floor(entry.contentRect.height);
      setSize((previous) => {
        if (!width || !height) return null;
        return previous?.width === width && previous.height === height ? previous : { width, height };
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return size;
}
