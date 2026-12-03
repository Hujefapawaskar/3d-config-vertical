import { memo, useMemo } from 'react';
import { SRGBColorSpace } from 'three';
import type { ProductDefinition } from '@/core/model/product';
import { VIEW_ONLY_LAYER } from '@/features/viewer3d/scene/layers';
import { stageVolume } from '@/features/viewer3d/scene/stageVolume';

/** Slightly darker than the backdrop, so the floor reads as a surface without a visible edge. */
const FLOOR_TINT = '#cdd5df';
const FLOOR_STRENGTH = 0.5;
/** Just under the contact shadow, which is drawn on top of it. */
const FLOOR_HEIGHT = -0.004;

/** White disc whose opacity eases out to nothing at the rim; the material tints it. */
function drawFloorFade(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const center = size / 2;
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.45, 'rgba(255, 255, 255, 0.6)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  return canvas;
}

/**
 * A subtle floor under the product, so it stands on something rather than floating on the
 * backdrop. View-only: the contact-shadow camera must not see it, or the whole ground would
 * bake as one solid shadow. The texture is declared in JSX so R3F disposes it on unmount.
 */
export const StudioFloor = memo(function StudioFloor({ product }: { product: ProductDefinition }) {
  const { extent } = useMemo(() => stageVolume(product), [product]);
  const fade = useMemo(drawFloorFade, []);

  return (
    <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_HEIGHT} layers={VIEW_ONLY_LAYER} renderOrder={-1}>
      <circleGeometry args={[extent / 2, 64]} />
      <meshBasicMaterial
        color={FLOOR_TINT}
        opacity={FLOOR_STRENGTH}
        transparent
        depthWrite={false}
        toneMapped={false}
      >
        <canvasTexture attach="map" args={[fade]} colorSpace={SRGBColorSpace} />
      </meshBasicMaterial>
    </mesh>
  );
});
