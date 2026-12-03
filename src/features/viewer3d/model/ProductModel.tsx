import { useThree } from '@react-three/fiber';
import { useEffect, useState, type RefObject } from 'react';
import type { Mesh } from 'three';
import type { ModelDefinition } from '@/core/model/product';
import { useConfiguratorStoreApi, useOptionEffects } from '@/core/store/hooks';
import type { CaptureSubject } from '@/features/viewer3d/capture/captureViews';
import { useFrameAppearance } from '@/features/viewer3d/frame/useFrameAppearance';
import { useSurfaceInteraction } from '@/features/viewer3d/interaction/useSurfaceInteraction';
import { useModelScene } from '@/features/viewer3d/model/modelLoading';
import { createModelView, type ModelView } from '@/features/viewer3d/model/modelView';

interface ProductModelProps {
  model: ModelDefinition;
  /** Receives the model on screen, for product shots. */
  captureSubject: RefObject<CaptureSubject | null>;
  /** The model is on screen. */
  onShown: () => void;
  /** What casts the contact shadow changed (frame shown or hidden). */
  onShadowChange: () => void;
}

const NO_MESHES: readonly Mesh[] = [];

/**
 * The configured product: the GLB as delivered (at the origin, standing on the ground, never
 * scaled) with the live print, lining and frame finish. Suspends while the GLB downloads.
 */
export function ProductModel({ model, captureSubject, onShown, onShadowChange }: ProductModelProps) {
  const scene = useModelScene(model);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const store = useConfiguratorStoreApi();
  const frameEffect = useOptionEffects().frame;
  const [view, setView] = useState<ModelView | null>(null);

  useEffect(() => {
    const anisotropy = gl.capabilities.getMaxAnisotropy();
    const next = createModelView({ source: scene, model, store, anisotropy, onChange: invalidate });
    setView(next);
    return () => next.dispose();
  }, [scene, model, store, gl, invalidate]);

  useEffect(() => {
    if (!view) return;
    const subject: CaptureSubject = { model, paintNow: view.paintNow };
    captureSubject.current = subject;
    onShown();
    return () => {
      if (captureSubject.current === subject) captureSubject.current = null;
    };
  }, [view, model, captureSubject, onShown]);

  useFrameAppearance(view?.frame ?? null, frameEffect, onShadowChange);
  const handlers = useSurfaceInteraction(model, view?.printMeshes ?? NO_MESHES);

  if (!view) return null;
  return <primitive object={view.root} {...handlers} />;
}
