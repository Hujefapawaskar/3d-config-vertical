import { ContactShadows } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo } from 'react';
import type { ProductDefinition } from '@/core/model/product';
import { stageVolume } from '@/features/viewer3d/scene/stageVolume';

interface GroundShadowProps {
  product: ProductDefinition;
  /** Changes whenever what casts the shadow changes: a model was shown, the frame added or removed. */
  bakeId: number;
}

/**
 * drei blurs the bake by drawing a plane at world y = 0 through the shadow camera, which sits
 * at this position looking up. Above the ground, that plane falls behind the camera and the
 * blur passes wipe the bake, so the shadow sits a hair below the ground instead.
 */
const SHADOW_POSITION: [number, number, number] = [0, -0.002, 0];

/**
 * How far above the ground geometry still darkens the floor, relative to the tallest model.
 * The shadow fades with height, so a short reach would leave the high canopy nearly
 * shadowless; this keeps the whole roof casting an even shade with darker feet.
 */
const SHADOW_REACH = 2.5;

/**
 * Soft contact shadow under the product, baked once instead of every frame. drei's
 * ContactShadows bakes on the first frame after each render (frames={1}), so a new
 * `bakeId` re-renders it and requests that frame.
 */
export const GroundShadow = memo(function GroundShadow({ product, bakeId }: GroundShadowProps) {
  const invalidate = useThree((state) => state.invalidate);
  const { extent, height } = useMemo(() => stageVolume(product), [product]);

  useEffect(() => {
    invalidate();
  }, [bakeId, invalidate]);

  return (
    <ContactShadows
      frames={1}
      scale={extent}
      far={height * SHADOW_REACH}
      resolution={1024}
      blur={2.6}
      opacity={0.42}
      color="#1e293b"
      position={SHADOW_POSITION}
    />
  );
});
