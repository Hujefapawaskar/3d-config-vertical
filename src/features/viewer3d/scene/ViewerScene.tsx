import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useActiveModel, useProduct } from '@/core/store/hooks';
import { CameraRig } from '@/features/viewer3d/camera/CameraRig';
import type { CaptureSubject } from '@/features/viewer3d/capture/captureViews';
import { useViewerApi } from '@/features/viewer3d/capture/useViewerApi';
import { usePreloadModels } from '@/features/viewer3d/model/modelLoading';
import { ProductModel } from '@/features/viewer3d/model/ProductModel';
import { GroundShadow } from '@/features/viewer3d/scene/GroundShadow';
import { StudioFloor } from '@/features/viewer3d/scene/StudioFloor';
import { StudioLighting } from '@/features/viewer3d/scene/StudioLighting';

interface ViewerSceneProps {
  /** True while no model is on screen yet (first load, or a size whose model is downloading). */
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
}

/** Suspense fallback that only reports the suspension: the loading UI is HTML over the canvas. */
function SuspenseSignal({ onSuspend }: { onSuspend: () => void }) {
  useEffect(() => {
    onSuspend();
  }, [onSuspend]);
  return null;
}

/** Everything inside the canvas: studio, camera, the product, its floor and shadow. */
export function ViewerScene({ loading, onLoadingChange }: ViewerSceneProps) {
  const product = useProduct();
  const model = useActiveModel();
  const captureSubject = useRef<CaptureSubject | null>(null);
  const [shadowBake, setShadowBake] = useState(0);

  useViewerApi(captureSubject);
  usePreloadModels(product, !loading);

  const rebakeShadow = useCallback(() => setShadowBake((bake) => bake + 1), []);
  const handleShown = useCallback(() => {
    onLoadingChange(false);
    rebakeShadow();
  }, [onLoadingChange, rebakeShadow]);
  const handleSuspend = useCallback(() => onLoadingChange(true), [onLoadingChange]);

  return (
    <>
      <StudioLighting />
      <CameraRig model={model} />
      <StudioFloor product={product} />
      <GroundShadow product={product} bakeId={shadowBake} />
      <Suspense fallback={<SuspenseSignal onSuspend={handleSuspend} />}>
        <ProductModel
          key={model.id}
          model={model}
          captureSubject={captureSubject}
          onShown={handleShown}
          onShadowChange={rebakeShadow}
        />
      </Suspense>
    </>
  );
}
