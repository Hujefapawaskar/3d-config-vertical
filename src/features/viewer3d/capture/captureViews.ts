import type { RootState } from '@react-three/fiber';
import { PerspectiveCamera, Vector2 } from 'three';
import type { Configuration, TextLayer } from '@/core/model/configuration';
import type { ModelDefinition } from '@/core/model/product';
import { ensureFontsLoaded } from '@/core/rendering/fonts';
import { preloadAssets } from '@/core/rendering/imageCache';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import { productPose, type Lens } from '@/features/viewer3d/camera/framing';
import { createStudioBackdropTexture } from '@/features/viewer3d/scene/studioBackdrop';
import type { CapturedView, ViewPreset } from '@/features/viewer3d/viewerApi';

/** The model on screen, as far as product shots are concerned. */
export interface CaptureSubject {
  model: ModelDefinition;
  /** Repaints the print texture synchronously from the current store state. */
  paintNow(): void;
}

export interface CaptureContext {
  getThree: () => RootState;
  store: ConfiguratorStore;
  getSubject: () => CaptureSubject | null;
}

const SHOT_FOV_DEG = 30;
const JPEG_QUALITY = 0.9;

/** Every image and web font of the design, decoded – a shot must never show a placeholder. */
async function artworkReady(configuration: Configuration): Promise<void> {
  const texts = Object.values(configuration.sections)
    .flatMap((section) => section.layers)
    .filter((layer): layer is TextLayer => layer.type === 'text');
  await Promise.all([preloadAssets(Object.values(configuration.assets)), ensureFontsLoaded(texts)]);
}

/**
 * Renders the presets with a dedicated camera into the viewer's own canvas, resized to the
 * requested pixel size, reading each image back right after rendering. All of it happens in
 * one task, and the customer's view is re-rendered before returning, so the browser never
 * paints the intermediate frames – the interactive camera is never touched, even in a
 * picture-in-picture viewer.
 */
function renderShots(
  { gl, scene, camera }: RootState,
  model: ModelDefinition,
  presets: readonly ViewPreset[],
  { width, height }: { width: number; height: number },
): CapturedView[] {
  const lens: Lens = { fovDeg: SHOT_FOV_DEG, aspect: width / height };
  const shotCamera = new PerspectiveCamera(lens.fovDeg, lens.aspect, 0.05, 200);
  shotCamera.layers.enableAll();
  const backdrop = createStudioBackdropTexture(width, height);
  const pixelRatio = gl.getPixelRatio();
  const viewSize = gl.getSize(new Vector2());
  const background = scene.background;

  gl.setPixelRatio(1);
  gl.setSize(width, height, false);
  scene.background = backdrop;
  try {
    return presets.map(({ id, label, azimuthDeg, elevationDeg }) => {
      const pose = productPose(model, { azimuthDeg, elevationDeg }, lens);
      shotCamera.position.copy(pose.position);
      shotCamera.lookAt(pose.target);
      gl.render(scene, shotCamera);
      return { id, label, width, height, dataUrl: gl.domElement.toDataURL('image/jpeg', JPEG_QUALITY) };
    });
  } finally {
    scene.background = background;
    gl.setPixelRatio(pixelRatio);
    gl.setSize(viewSize.x, viewSize.y, false);
    gl.render(scene, camera);
    backdrop.dispose();
  }
}

/** Clean product shots for the production PDF: no editor highlights, fixed angles. */
export async function captureViews(
  { getThree, store, getSubject }: CaptureContext,
  presets: readonly ViewPreset[],
  size: { width: number; height: number },
): Promise<CapturedView[]> {
  await artworkReady(store.getState().configuration);
  const subject = getSubject();
  if (!subject) throw new Error('The 3D preview is still loading');
  const { actions } = store.getState();
  actions.setCaptureMode(true);
  try {
    subject.paintNow();
    return renderShots(getThree(), subject.model, presets, size);
  } finally {
    actions.setCaptureMode(false);
    getThree().invalidate();
  }
}
