import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Size2 } from '@/core/model/product';
import { createViewController, type ViewController } from './viewController';
import type { ViewInsets } from './viewTransform';

/**
 * One view controller per editor. The panel is re-fitted when another section is shown or
 * the panel changes size (tent size option); container resizes keep the user's zoom unless
 * the panel is still fitted.
 */
export function useViewController(
  viewport: Size2 | null,
  panel: Size2,
  sectionId: string,
  overlayInsets: Partial<ViewInsets> = {},
): ViewController {
  const [controller] = useState(createViewController);
  const { width, height } = panel;
  // Plain numbers, so a parent passing a new object literal every render does not re-lay out.
  const { top = 0, right = 0, bottom = 0, left = 0 } = overlayInsets;
  const fitKey = `${sectionId}:${width}x${height}`;
  const laidOutKey = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!viewport) return;
    const overlay = { top, right, bottom, left };
    controller.layout(viewport, { width, height }, overlay, laidOutKey.current !== fitKey);
    laidOutKey.current = fitKey;
  }, [controller, viewport, width, height, fitKey, top, right, bottom, left]);

  useEffect(() => () => controller.dispose(), [controller]);

  return controller;
}
