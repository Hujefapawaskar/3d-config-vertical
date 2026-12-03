import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useState, type ComponentRef } from 'react';
import { PerspectiveCamera } from 'three';
import type { ModelDefinition } from '@/core/model/product';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { createCameraDirector, type CameraDirector } from '@/features/viewer3d/camera/cameraDirector';
import { VIEW_ONLY_LAYER } from '@/features/viewer3d/scene/layers';

type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;

/**
 * Orbit controls (rotate and zoom; no pan, so the product always stays centred) and the
 * camera director, which frames each model, flies to the panel requested through
 * `ui.cameraFocus` – or home for `null` – and keeps the framing when the canvas resizes.
 */
export function CameraRig({ model }: { model: ModelDefinition }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const store = useConfiguratorStoreApi();
  const [controls, setControls] = useState<OrbitControlsImpl | null>(null);
  const [director, setDirector] = useState<CameraDirector | null>(null);

  useLayoutEffect(() => {
    camera.layers.enable(VIEW_ONLY_LAYER);
  }, [camera]);

  useEffect(() => {
    if (!controls || !(camera instanceof PerspectiveCamera)) return;
    const next = createCameraDirector(camera, controls, invalidate);
    setDirector(next);
    return () => next.dispose();
  }, [camera, controls, invalidate]);

  useEffect(() => {
    director?.showModel(model);
  }, [director, model]);

  useEffect(() => {
    director?.refit();
  }, [director, aspect]);

  useEffect(() => {
    if (!director) return;
    return store.subscribe((state, previous) => {
      const { cameraFocus } = state.ui;
      if (cameraFocus !== previous.ui.cameraFocus) director.focus(cameraFocus.sectionId);
    });
  }, [director, store]);

  const release = useCallback(() => director?.release(), [director]);

  return (
    <OrbitControls
      ref={setControls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.7}
      zoomSpeed={0.8}
      onStart={release}
    />
  );
}
