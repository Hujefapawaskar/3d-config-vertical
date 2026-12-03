import { beforeAll, describe, expect, it } from 'vitest';
import { insetPolygon, pointInPolygon, polygonCentroid, signedPolygonArea } from '@/core/geometry/polygon';
import { productionScale, uvFromDesignMm, zoneDesignSize, zoneOutlineMm } from '@/core/geometry/sectionSpace';
import type { Affine2D, ModelDefinition, PrintZone, Vec3Tuple } from '@/core/model/product';
import { canopyTent } from '@/products/canopy-tent/product';
import { readMaterialTriangles, type SurfaceTriangle } from '@/test/gltfSurface';
import { add, cross, dot, length, normalize, scale, sub } from '@/test/vec3';

/**
 * NO-DEFORMATION PROOF, on the real meshes.
 *
 * Artwork placed in the 2D editor (design millimetres) reaches the 3D surface through
 *   design mm ──(the zone's transform)──▶ UV ──(the mesh's own parametrization)──▶ 3D.
 * Inside one triangle both maps are affine, so their composition has a constant 3×2
 * Jacobian J. Its columns a = J·x̂ and b = J·ŷ are the surface displacement of one design
 * millimetre to the right and down. Undistorted artwork means J is a similarity at
 * production scale: |a| = |b| = 1 / productionScale (metres per millimetre) and a ⟂ b.
 *
 * Below, a and b are multiplied by productionScale, so the ideal is a pair of orthogonal
 * UNIT vectors: one printed millimetre per design millimetre, in every direction.
 */

const UP: Vec3Tuple = [0, 1, 0];

/**
 * Needle and cap triangles (area below 1e-4 × longest edge², thinner than 1 : 5000) have
 * Jacobians dominated by the float32 rounding of their vertices and carry no visible
 * artwork, so they are skipped like zero-area triangles.
 */
const MIN_SHAPE_QUALITY = 1e-4;

/**
 * Tolerances, derived from the measured data:
 *
 * - FIT: the area-weighted least-squares metric of each whole panel – the part the zone
 *   transform controls – is a similarity within 0.25% on every panel but one (0.64% on the
 *   6.5×6.5 right valance, where one UV-collapsed sliver biased the extraction). 1% leaves
 *   room for that, yet a 3% stretch injected into the transform fails every panel.
 * - LOCAL: what remains per triangle is the mesh's own UV non-uniformity, which no affine
 *   transform can remove (and the mesh must not be modified). The worst area-weighted
 *   means are 4.5% stretch (8×8 peaks: coarse UVs near the apex) and 1.1% shear; valances
 *   stay below 1%. An injected 10% stretch pushes every panel's mean past 6%.
 * - COVERAGE: outline area and surface area agree within 1.1% (outline simplification).
 * - AXES: the mean design axes follow the viewer's right and the downhill direction with
 *   a cosine above 0.999 everywhere; 0.99 (8°) rejects any rotated or swapped axis.
 * - MIRRORED: the UV map keeps the fabric's handedness everywhere but in a few slivers at
 *   the 5×5 apex (0.0002% of a panel at most).
 */
const MAX_FIT_ERROR = 0.01;
const MAX_MEAN_LOCAL_STRETCH = 0.06;
const MAX_MEAN_LOCAL_SHEAR = 0.02;
const MAX_COVERAGE_ERROR = 0.02;
const MIN_AXIS_ALIGNMENT = 0.99;
const MAX_MIRRORED_AREA = 1e-4;

interface SurfaceSample {
  /** Printed millimetres per design millimetre along design x (right) and y (down). */
  right: Vec3Tuple;
  down: Vec3Tuple;
  /** Triangle area in m². */
  area: number;
  /** Unit normal from the triangle's winding (the mesh winds every triangle the same way). */
  normal: Vec3Tuple;
}

const squared = (x: number, y: number): number => x * x + y * y;

/** Area ÷ longest edge² (0.433 for an equilateral triangle, 0 for a degenerate one). */
function shapeQuality(doubleArea: number, squaredEdges: number[]): number {
  const longest = Math.max(...squaredEdges);
  return longest > 0 ? doubleArea / 2 / longest : 0;
}

function surfaceSample(
  triangle: SurfaceTriangle,
  designToUv: Affine2D,
  mmPerMetre: number,
): SurfaceSample | null {
  const [p0, p1, p2] = triangle.positions;
  const [t0, t1, t2] = triangle.uvs;
  const e1 = sub(p1, p0);
  const e2 = sub(p2, p0);
  const [du1, dv1, du2, dv2] = [t1[0] - t0[0], t1[1] - t0[1], t2[0] - t0[0], t2[1] - t0[1]];
  const normal = cross(e1, e2);
  const uvDoubleArea = du1 * dv2 - du2 * dv1;

  const edges3d = [dot(e1, e1), dot(e2, e2), dot(sub(p2, p1), sub(p2, p1))];
  const edgesUv = [squared(du1, dv1), squared(du2, dv2), squared(du2 - du1, dv2 - dv1)];
  const degenerate =
    shapeQuality(length(normal), edges3d) < MIN_SHAPE_QUALITY ||
    shapeQuality(Math.abs(uvDoubleArea), edgesUv) < MIN_SHAPE_QUALITY;
  if (degenerate) return null;

  // UV → 3D: solve [∂P/∂u ∂P/∂v] · [Δuv₁ Δuv₂] = [e₁ e₂].
  const dPdu = scale(sub(scale(e1, dv2), scale(e2, dv1)), 1 / uvDoubleArea);
  const dPdv = scale(sub(scale(e2, du1), scale(e1, du2)), 1 / uvDoubleArea);
  // design mm → UV (linear part, canvas order): ∂(u, v)/∂x = (a, b), ∂(u, v)/∂y = (c, d).
  const [a, b, c, d] = designToUv;
  return {
    right: scale(add(scale(dPdu, a), scale(dPdv, b)), mmPerMetre),
    down: scale(add(scale(dPdu, c), scale(dPdv, d)), mmPerMetre),
    area: length(normal) / 2,
    normal: normalize(normal),
  };
}

/** Area-weighted mean of `value` over the samples. */
function areaMean(samples: readonly SurfaceSample[], value: (sample: SurfaceSample) => number): number {
  const total = samples.reduce((sum, sample) => sum + sample.area, 0);
  return samples.reduce((sum, sample) => sum + value(sample) * sample.area, 0) / total;
}

/** Area-weighted mean direction of a per-sample vector. */
function areaMeanDirection(
  samples: readonly SurfaceSample[],
  value: (sample: SurfaceSample) => Vec3Tuple,
): Vec3Tuple {
  return normalize(
    samples.reduce<Vec3Tuple>((sum, s) => add(sum, scale(normalize(value(s)), s.area)), [0, 0, 0]),
  );
}

const stretchOf = ({ right, down }: SurfaceSample): number =>
  Math.max(length(right), length(down)) / Math.min(length(right), length(down)) - 1;

const shearOf = ({ right, down }: SurfaceSample): number =>
  Math.abs(dot(right, down)) / (length(right) * length(down));

interface PanelAnalysis {
  samples: SurfaceSample[];
  /** Area-weighted mean normal, oriented away from the tent with zone.anchor.normal. */
  outward: Vec3Tuple;
  /** +1 when the mesh winding faces outward on this panel, −1 when it faces inward. */
  windingSign: number;
  /** Surface area of the panel's triangles ÷ area of the zone outline (both in printed mm²). */
  coverage: number;
}

function analyzePanel(
  model: ModelDefinition,
  zone: PrintZone,
  triangles: readonly SurfaceTriangle[],
): PanelAnalysis {
  const mmPerMetre = productionScale(model);
  const designSize = zoneDesignSize(zone, model);
  const designToUv = uvFromDesignMm(zone, designSize);
  const [panelPolygon] = zone.printPolygons;

  const samples = triangles
    .filter((triangle) => pointInPolygon(polygonCentroid(triangle.uvs), panelPolygon))
    .map((triangle) => surfaceSample(triangle, designToUv, mmPerMetre))
    .filter((sample) => sample !== null);

  const meanNormal = areaMeanDirection(samples, (sample) => sample.normal);
  const windingSign = Math.sign(dot(meanNormal, zone.anchor.normal));
  const surfaceMm2 = samples.reduce((sum, sample) => sum + sample.area, 0) * mmPerMetre ** 2;
  const outlineMm2 = Math.abs(signedPolygonArea(zoneOutlineMm(zone, designSize)));
  return { samples, outward: scale(meanNormal, windingSign), windingSign, coverage: surfaceMm2 / outlineMm2 };
}

/**
 * Least-squares view of the whole panel: the area-weighted mean of the metric tensor
 * G = Jᵀ·J (rotation-invariant, so the gently curved peaks average correctly).
 */
function panelFit(samples: readonly SurfaceSample[]): { stretch: number; shear: number; scale: number } {
  const g11 = areaMean(samples, (s) => dot(s.right, s.right));
  const g12 = areaMean(samples, (s) => dot(s.right, s.down));
  const g22 = areaMean(samples, (s) => dot(s.down, s.down));
  return {
    stretch: Math.sqrt(g11 / g22) - 1,
    shear: g12 / Math.sqrt(g11 * g22),
    scale: Math.sqrt(Math.sqrt(g11 * g22 - g12 * g12)),
  };
}

describe.each(Object.values(canopyTent.models))('print zones of the $id tent model', (model) => {
  const panels = new Map<string, PanelAnalysis>();
  const panelOf = (zone: PrintZone): PanelAnalysis => {
    const analysis = panels.get(zone.id);
    if (!analysis) throw new Error(`No analysis for ${zone.id}`);
    return analysis;
  };

  beforeAll(async () => {
    const triangles = await readMaterialTriangles(model, model.materials.print);
    for (const zone of model.zones.sections) panels.set(zone.id, analyzePanel(model, zone, triangles));
  }, 30_000);

  it('has a print zone for every section of the product', () => {
    const zoneIds = model.zones.sections.map((zone) => zone.id);
    expect(zoneIds.sort()).toEqual(canopyTent.sections.map((section) => section.id).sort());
  });

  it.each(model.zones.sections)('$id: the outline has the surface area of the panel', (zone) => {
    const { samples, coverage } = panelOf(zone);
    expect(samples.length).toBeGreaterThan(100);
    expect(Math.abs(coverage - 1)).toBeLessThan(MAX_COVERAGE_ERROR);
  });

  it.each(model.zones.sections)(
    '$id: design millimetres reach the surface as a similarity at print scale',
    (zone) => {
      const fit = panelFit(panelOf(zone).samples);
      expect(Math.abs(fit.stretch)).toBeLessThan(MAX_FIT_ERROR);
      expect(Math.abs(fit.shear)).toBeLessThan(MAX_FIT_ERROR);
      expect(Math.abs(fit.scale - 1)).toBeLessThan(MAX_FIT_ERROR);
    },
  );

  it.each(model.zones.sections)("$id: local distortion stays within the mesh's own UV tolerance", (zone) => {
    const { samples } = panelOf(zone);
    expect(areaMean(samples, stretchOf)).toBeLessThan(MAX_MEAN_LOCAL_STRETCH);
    expect(areaMean(samples, shearOf)).toBeLessThan(MAX_MEAN_LOCAL_SHEAR);
  });

  it.each(model.zones.sections)(
    '$id: seen from outside, design x runs right and y runs down the panel',
    (zone) => {
      const { samples, outward } = panelOf(zone);
      const right = areaMeanDirection(samples, (sample) => sample.right);
      const down = areaMeanDirection(samples, (sample) => sample.down);

      // A viewer outside sees right = up × n and down = −up, so r × d = −n: not mirrored.
      expect(dot(cross(right, down), outward)).toBeLessThan(0);
      expect(dot(down, UP)).toBeLessThan(0);

      // Nor rotated: the axes follow the panel's own right and downhill directions.
      const viewerRight = normalize(cross(UP, outward));
      const downhill = normalize(sub(scale(outward, dot(UP, outward)), UP));
      expect(dot(right, viewerRight)).toBeGreaterThan(MIN_AXIS_ALIGNMENT);
      expect(dot(down, downhill)).toBeGreaterThan(MIN_AXIS_ALIGNMENT);
    },
  );

  it.each(model.zones.sections)(
    '$id: no part of the fabric shows mirrored artwork, folds included',
    (zone) => {
      const { samples, windingSign } = panelOf(zone);
      // right × down is parallel to each triangle's normal; seen from the fabric's outer side
      // (the winding normal, flipped by windingSign) it must point away from the viewer.
      const mirrored = (sample: SurfaceSample) =>
        dot(cross(sample.right, sample.down), sample.normal) * windingSign >= 0 ? 1 : 0;
      expect(areaMean(samples, mirrored)).toBeLessThan(MAX_MIRRORED_AREA);
    },
  );

  it.each(model.zones.sections)('$id: the safe area is an inset of the printable shape', (zone) => {
    const outline = zoneOutlineMm(zone, zoneDesignSize(zone, model));
    const safeArea = insetPolygon(outline, canopyTent.design.safeAreaMm);
    expect(safeArea.length).toBeGreaterThanOrEqual(3);
    expect(safeArea.every((point) => pointInPolygon(point, outline))).toBe(true);
    expect(Math.abs(signedPolygonArea(safeArea))).toBeLessThan(Math.abs(signedPolygonArea(outline)));
  });
});
