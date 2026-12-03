import type { Mesh, MeshStandardMaterial, Object3D, Texture } from 'three';
import type { ModelDefinition } from '@/core/model/product';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import { createFrameFinish, type FrameFinish } from '@/features/viewer3d/frame/frameFinish';
import { createModelInstance } from '@/features/viewer3d/model/modelInstance';
import { createAtlasSurface } from '@/features/viewer3d/print/atlasSurface';
import { startAtlasSync } from '@/features/viewer3d/print/atlasSync';
import { shadingMapFor } from '@/features/viewer3d/print/shadingMaps';

/** About 1.2 mm per texel on an 8 ft peak: crisp at the closest zoom the orbit allows. */
const PRINT_ATLAS_PX = 2048;
/** The lining only carries flat panel colours. */
const LINING_ATLAS_PX = 1024;
/**
 * The GLB authors its fabric as glossy vinyl (roughness ≈ 0.28 across the map). At grazing
 * angles that mirrors the bright studio and washes dark prints out to slate grey, so the print
 * is shown as satin fabric instead: the map's variation kept, its level raised to ≈ 0.6.
 */
const PRINT_ROUGHNESS_SCALE = 2.2;

/** Everything one displayed model owns, created together and disposed together. */
export interface ModelView {
  root: Object3D;
  printMeshes: readonly Mesh[];
  /** Null when the model has no frame material. */
  frame: FrameFinish | null;
  /** Repaints the print texture synchronously (before product shots). */
  paintNow(): void;
  dispose(): void;
}

interface ModelViewOptions {
  /** The cached GLTF scene – read only. */
  source: Object3D;
  model: ModelDefinition;
  store: ConfiguratorStore;
  anisotropy: number;
  /** Called whenever the model looks different, to request a frame. */
  onChange: () => void;
}

/** Shows a texture as the base colour, untinted: the texture holds the customer's exact colours. */
function showTexture(material: MeshStandardMaterial, texture: Texture): void {
  material.map = texture;
  material.color.set('#ffffff');
  material.needsUpdate = true;
}

export function createModelView({ source, model, store, anisotropy, onChange }: ModelViewOptions): ModelView {
  const instance = createModelInstance(source, model.materials);
  const surfaceFor = (material: MeshStandardMaterial, size: number) => {
    const surface = createAtlasSurface(size, anisotropy);
    showTexture(material, surface.texture);
    return surface;
  };
  const print = surfaceFor(instance.printMaterial, PRINT_ATLAS_PX);
  instance.printMaterial.roughness *= PRINT_ROUGHNESS_SCALE;
  const lining = instance.liningMaterial && surfaceFor(instance.liningMaterial, LINING_ATLAS_PX);
  const frame = instance.frameMaterial && createFrameFinish(instance.frameMaterial, instance.frameMeshes);
  const sync = startAtlasSync({
    store,
    model,
    print,
    lining,
    shading: shadingMapFor(model.url, instance.printSourceMap),
    onPaint: onChange,
  });

  return {
    root: instance.root,
    printMeshes: instance.printMeshes,
    frame,
    paintNow: sync.paintNow,
    dispose() {
      sync.stop();
      frame?.dispose();
      print.dispose();
      lining?.dispose();
      instance.dispose();
    },
  };
}
