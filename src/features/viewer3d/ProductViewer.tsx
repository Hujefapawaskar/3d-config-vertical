import { Canvas } from '@react-three/fiber';
import { useCallback, useState } from 'react';
import { NeutralToneMapping, SRGBColorSpace } from 'three';
import { useActiveModel, useProduct } from '@/core/store/hooks';
import { LoadingOverlay } from '@/features/viewer3d/hud/LoadingOverlay';
import { ViewerErrorBoundary } from '@/features/viewer3d/hud/ViewerErrorBoundary';
import { ViewerHud } from '@/features/viewer3d/hud/ViewerHud';
import { ViewerUnavailable } from '@/features/viewer3d/hud/ViewerUnavailable';
import { forgetModel } from '@/features/viewer3d/model/modelLoading';
import { ViewerScene } from '@/features/viewer3d/scene/ViewerScene';
import { STUDIO_BACKDROP_CSS } from '@/features/viewer3d/scene/studioBackdrop';
import { cn } from '@/ui/cn';

const GL_OPTIONS = {
  antialias: true,
  alpha: true,
  // Neutral keeps the customer's colours true; ACES would shift hues and wash out brights.
  toneMapping: NeutralToneMapping,
  outputColorSpace: SRGBColorSpace,
};
const CAMERA_OPTIONS = { fov: 32, near: 0.1, far: 100 };
const BACKDROP_STYLE = { backgroundImage: STUDIO_BACKDROP_CSS };

/**
 * The interactive 3D preview of the configured product. Fills its parent at any size, from
 * a picture-in-picture card to full screen, and only renders when something changed.
 */
export function ProductViewer({ className }: { className?: string }) {
  const product = useProduct();
  const model = useActiveModel();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [touched, setTouched] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const markTouched = useCallback(() => setTouched(true), []);
  const fail = useCallback(() => {
    setFailed(true);
    setLoading(false);
  }, []);
  const retry = useCallback(() => {
    forgetModel(model);
    setFailed(false);
    setLoading(true);
    setAttempt((count) => count + 1);
  }, [model]);

  return (
    <div
      className={cn('bg-stage @container relative isolate overflow-hidden', className)}
      style={BACKDROP_STYLE}
    >
      <ViewerErrorBoundary key={attempt} onError={fail} fallback={<ViewerUnavailable onRetry={retry} />}>
        <div
          role="img"
          aria-label={`3D preview of your ${product.title.toLowerCase()}`}
          className="absolute inset-0"
          onPointerDown={markTouched}
          onWheel={markTouched}
        >
          <Canvas
            frameloop="demand"
            dpr={[1, 2]}
            gl={GL_OPTIONS}
            camera={CAMERA_OPTIONS}
            fallback={<ViewerUnavailable />}
          >
            <ViewerScene loading={loading} onLoadingChange={setLoading} />
          </Canvas>
        </div>
      </ViewerErrorBoundary>
      <LoadingOverlay visible={loading} />
      {/* Rotate hints and view controls mean nothing over the "unavailable" message. */}
      {!failed && <ViewerHud hintVisible={!touched && !loading} />}
    </div>
  );
}
