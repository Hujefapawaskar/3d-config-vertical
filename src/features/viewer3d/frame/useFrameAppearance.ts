import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { OptionEffects } from '@/core/model/product';
import type { FrameFinish } from '@/features/viewer3d/frame/frameFinish';
import { frameLook } from '@/features/viewer3d/frame/frameLook';
import { prefersReducedMotion } from '@/ui/motion';

/**
 * Applies the frame option to the model: finish changes animate, a newly shown model starts
 * with its look at once. `onCastersChange` runs when the frame starts or stops casting the
 * contact shadow (a frame that is not included casts none).
 */
export function useFrameAppearance(
  frame: FrameFinish | null,
  effect: OptionEffects['frame'],
  onCastersChange: () => void,
): void {
  const invalidate = useThree((state) => state.invalidate);
  const { included = true, tint, finish } = effect ?? {};
  const look = useMemo(() => frameLook({ included, tint, finish }), [included, tint, finish]);
  const styledFrame = useRef<FrameFinish | null>(null);

  // Layout effect: the ghost's shadow layer must be set before the shadow re-bakes.
  useLayoutEffect(() => {
    if (!frame) return;
    const animate = styledFrame.current === frame && !prefersReducedMotion();
    styledFrame.current = frame;
    frame.apply(look, { animate, onChange: invalidate });
  }, [frame, look, invalidate]);

  useEffect(() => {
    onCastersChange();
  }, [included, onCastersChange]);
}
