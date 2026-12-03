import { Mesh, type Material, type MeshStandardMaterial, type Object3D, type Texture } from 'three';
import type { ModelDefinition } from '@/core/model/product';

/**
 * A viewer's private copy of a loaded GLB.
 *
 * useGLTF caches one parsed scene per URL and shares it, so that scene is never mutated:
 * the graph is cloned (geometry stays shared – it is never modified, let alone scaled) and
 * every material the viewer customizes is cloned as well. Only the clones are disposed.
 */
export interface ModelInstance {
  root: Object3D;
  /** Meshes of the printed fabric: the raycast targets for picking and dragging artwork. */
  printMeshes: Mesh[];
  printMaterial: MeshStandardMaterial;
  liningMaterial: MeshStandardMaterial | null;
  frameMaterial: MeshStandardMaterial | null;
  frameMeshes: Mesh[];
  /** The print fabric's base-colour texture as delivered: its baked folds become the shading map. */
  printSourceMap: Texture | null;
  dispose(): void;
}

type MaterialRole = 'print' | 'lining' | 'frame';

/** Frame and hardware are never picked: skipping them keeps hover raycasts cheap. */
const skipRaycast: Mesh['raycast'] = () => undefined;

function isStandardMaterial(material: Material): material is MeshStandardMaterial {
  return 'isMeshStandardMaterial' in material;
}

function roleOf(material: Material, names: ModelDefinition['materials']): MaterialRole | null {
  if (material.name === names.print) return 'print';
  if (material.name === names.lining) return 'lining';
  if (material.name === names.frame) return 'frame';
  return null;
}

export function createModelInstance(source: Object3D, names: ModelDefinition['materials']): ModelInstance {
  const root = source.clone(true);
  const clones = new Map<Material, MeshStandardMaterial>();
  const byRole: Partial<Record<MaterialRole, MeshStandardMaterial>> = {};
  const printMeshes: Mesh[] = [];
  const frameMeshes: Mesh[] = [];
  let printSourceMap: Texture | null = null;

  root.traverse((object) => {
    if (!(object instanceof Mesh) || Array.isArray(object.material)) return;
    const original: Material = object.material;
    const role = roleOf(original, names);
    if (!role || !isStandardMaterial(original)) {
      object.raycast = skipRaycast;
      return;
    }
    let copy = clones.get(original);
    if (!copy) {
      copy = original.clone();
      clones.set(original, copy);
    }
    object.material = copy;
    byRole[role] = copy;
    if (role === 'print') {
      printSourceMap ??= original.map;
      printMeshes.push(object);
    }
    if (role === 'frame') {
      object.raycast = skipRaycast;
      frameMeshes.push(object);
    }
  });

  const printMaterial = byRole.print;
  if (!printMaterial) throw new Error(`The 3D model has no "${names.print}" print material`);

  return {
    root,
    printMeshes,
    printMaterial,
    liningMaterial: byRole.lining ?? null,
    frameMaterial: byRole.frame ?? null,
    frameMeshes,
    printSourceMap,
    dispose() {
      clones.forEach((material) => material.dispose());
    },
  };
}
