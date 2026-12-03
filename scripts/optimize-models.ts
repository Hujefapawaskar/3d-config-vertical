/**
 * Optimizes the source tent GLBs for the web WITHOUT touching geometry.
 *
 *   node scripts/optimize-models.ts <source-dir>
 *
 * What it does
 *  - Re-encodes the 2048px PNG textures as WebP (fabric maps keep 2048px, metal maps 1024px).
 *  - Removes the unused vertex-colour attributes (COLOR_0 is all white, COLOR_1/2 are
 *    authoring leftovers) – they cost memory and are never sampled by our materials.
 *  - Writes the result to public/models/tent-<size>.glb.
 *
 * What it deliberately does NOT do
 *  - No simplification, no quantization, no Draco/meshopt: every POSITION, NORMAL,
 *    TEXCOORD_0 and index value is kept bit-for-bit. The script re-reads both files at
 *    the end and fails loudly if any of those arrays differ (the "no deformation" check).
 */
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO, type Document, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

/** Source file name → output size id. */
const SOURCES: Record<string, string> = {
  'Tent_5_5.glb': '5x5',
  'Tent 6.5_6.5.glb': '6.5x6.5',
  'Tent_8_8.glb': '8x8',
};

const OUTPUT_DIR = resolve('public/models');
const GEOMETRY_ATTRIBUTES = ['POSITION', 'NORMAL', 'TEXCOORD_0'] as const;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function optimize(document: Document): Promise<void> {
  // 1. Drop unused vertex colours (no geometry change).
  for (const mesh of document.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      for (const semantic of prim.listSemantics()) {
        if (semantic.startsWith('COLOR_')) prim.setAttribute(semantic, null);
      }
    }
  }

  // 2. Textures → WebP. Fabric maps stay at full resolution (they carry the print),
  //    metal maps are halved – the frame tubes are thin and never fill the screen.
  await document.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      quality: 92,
      pattern: /^fabric_Mat/,
    }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      quality: 90,
      resize: [1024, 1024],
      pattern: /^Metal_mat/,
    }),
    dedup(),
    // keepAttributes: the lining (Inner_fabric) has no textures, but we paint it at runtime
    // through its UVs, so its TEXCOORD_0 must survive pruning.
    prune({ keepAttributes: true, keepSolidTextures: true }),
  );
}

/** Flattens every geometry-defining array of a document, keyed by mesh/primitive. */
function geometrySignature(document: Document): Map<string, ArrayLike<number>> {
  const out = new Map<string, ArrayLike<number>>();
  document
    .getRoot()
    .listMeshes()
    .forEach((mesh, meshIndex) => {
      mesh.listPrimitives().forEach((prim: Primitive, primIndex) => {
        const key = `${meshIndex}/${primIndex}`;
        for (const semantic of GEOMETRY_ATTRIBUTES) {
          const accessor = prim.getAttribute(semantic);
          if (accessor) out.set(`${key}/${semantic}`, accessor.getArray()!);
        }
        const indices = prim.getIndices();
        if (indices) out.set(`${key}/indices`, indices.getArray()!);
      });
    });
  return out;
}

function assertSameGeometry(a: Document, b: Document, label: string): void {
  const sa = geometrySignature(a);
  const sb = geometrySignature(b);
  if (sa.size !== sb.size) throw new Error(`${label}: primitive/attribute count changed`);
  for (const [key, arrA] of sa) {
    const arrB = sb.get(key);
    if (!arrB || arrA.length !== arrB.length) throw new Error(`${label}: ${key} length changed`);
    for (let i = 0; i < arrA.length; i++) {
      if (arrA[i] !== arrB[i]) throw new Error(`${label}: ${key}[${i}] changed (${arrA[i]} → ${arrB[i]})`);
    }
  }
}

async function main(): Promise<void> {
  const sourceDir = resolve(process.argv[2] ?? '_model_extract/glb');
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const files = readdirSync(sourceDir).filter((f) => f in SOURCES);
  if (files.length === 0) throw new Error(`No known tent GLBs found in ${sourceDir}`);

  for (const file of files) {
    const src = join(sourceDir, file);
    const dst = join(OUTPUT_DIR, `tent-${SOURCES[file]}.glb`);

    const document = await io.read(src);
    await optimize(document);
    await io.write(dst, document);

    // Verify: geometry of the written file must equal the untouched source.
    assertSameGeometry(await io.read(src), await io.read(dst), file);

    const before = (statSync(src).size / 1e6).toFixed(1);
    const after = (statSync(dst).size / 1e6).toFixed(1);
    console.log(`✔ ${file} → ${dst}  (${before} MB → ${after} MB, geometry identical)`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
