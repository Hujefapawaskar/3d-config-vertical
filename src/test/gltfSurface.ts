import { NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import type { ModelDefinition, Point2, Vec3Tuple } from '@/core/model/product';

/**
 * Reads the triangles of one material straight from a product's GLB, in world space –
 * the same way scripts/extract-print-zones.ts does – so tests can check the generated
 * print zones against the real mesh rather than against themselves.
 */

export interface SurfaceTriangle {
  /** World-space vertex positions in metres (node transforms applied). */
  positions: [Vec3Tuple, Vec3Tuple, Vec3Tuple];
  /** TEXCOORD_0 of each vertex (glTF convention: v points down). */
  uvs: [Point2, Point2, Point2];
}

/**
 * GLBs live in public/, which Vite serves at the base URL. The path is relative to the
 * project root, the working directory of every Vitest run.
 */
export function modelFilePath(model: ModelDefinition): string {
  return `public/${model.url.slice(import.meta.env.BASE_URL.length)}`;
}

/** Column-major 4×4 world matrix applied to a point. */
function worldTransform(node: Node): (point: ArrayLike<number>) => Vec3Tuple {
  const m = node.getWorldMatrix();
  return (p) => [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

export async function readMaterialTriangles(
  model: ModelDefinition,
  materialName: string,
): Promise<SurfaceTriangle[]> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(modelFilePath(model));
  const triangles: SurfaceTriangle[] = [];

  for (const node of document.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const toWorld = worldTransform(node);
    for (const primitive of mesh.listPrimitives()) {
      if (primitive.getMaterial()?.getName() !== materialName) continue;
      const position = primitive.getAttribute('POSITION');
      const texcoord = primitive.getAttribute('TEXCOORD_0');
      const indices = primitive.getIndices()?.getArray();
      if (!position || !texcoord || !indices) {
        throw new Error(`${materialName} primitive lacks POSITION, TEXCOORD_0 or indices`);
      }
      const point: number[] = [];
      const uv: number[] = [];
      const vertex = (index: number): { position: Vec3Tuple; uv: Point2 } => {
        const [u, v] = texcoord.getElement(index, uv);
        return { position: toWorld(position.getElement(index, point)), uv: [u, v] };
      };
      for (let i = 0; i + 2 < indices.length; i += 3) {
        const [a, b, c] = [vertex(indices[i]), vertex(indices[i + 1]), vertex(indices[i + 2])];
        triangles.push({ positions: [a.position, b.position, c.position], uvs: [a.uv, b.uv, c.uv] });
      }
    }
  }
  return triangles;
}
