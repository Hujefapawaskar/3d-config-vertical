import { applyAffine, composeAffine, invertAffine, scaleAffine } from '@/core/geometry/affine';
import { pointInPolygon, scalePolygon } from '@/core/geometry/polygon';
import type { Affine2D, ModelDefinition, Point2, PrintZone, Size2 } from '@/core/model/product';

/**
 * Coordinate spaces of a printable section and the transforms between them.
 *
 *   design mm ──(÷ design size)──▶ normalized design ──(zone.uvFromDesign)──▶ UV ──(× atlas px)──▶ atlas px
 *
 * - design mm: what the configuration stores and the 2D editor shows (true panel aspect).
 * - UV: the GLB texture coordinates the 3D renderer and the raycaster use.
 *
 * Because the design size has the panel's *physical* aspect ratio while the UV island may
 * be stretched (up to ±22% on the 5×5 valances), the non-uniform part of this mapping is
 * exactly what undoes the UV stretch – artwork appears undistorted on the 3D model.
 */

/** Millimeters of the real product per meter of the 3D model (uniform scale). */
export function productionScale(model: ModelDefinition): number {
  const modeledWidth = model.zones.bounds.max[0] - model.zones.bounds.min[0];
  return model.nominalWidthMm / modeledWidth;
}

/** Printed size of a zone in millimeters. */
export function zoneDesignSize(zone: PrintZone, model: ModelDefinition): Size2 {
  const scale = productionScale(model);
  return { width: zone.size.width * scale, height: zone.size.height * scale };
}

export function findZone(model: ModelDefinition, sectionId: string): PrintZone | undefined {
  return model.zones.sections.find((zone) => zone.id === sectionId);
}

/** design mm → UV */
export function uvFromDesignMm(zone: PrintZone, designSize: Size2): Affine2D {
  return composeAffine(zone.uvFromDesign, scaleAffine(1 / designSize.width, 1 / designSize.height));
}

/** UV → design mm */
export function designMmFromUv(zone: PrintZone, designSize: Size2): Affine2D {
  return invertAffine(uvFromDesignMm(zone, designSize));
}

/** design mm → pixel of a square texture atlas of `atlasSize` px. */
export function atlasFromDesignMm(zone: PrintZone, designSize: Size2, atlasSize: number): Affine2D {
  return composeAffine(scaleAffine(atlasSize), uvFromDesignMm(zone, designSize));
}

export function uvToDesignPoint(zone: PrintZone, designSize: Size2, uv: Point2): Point2 {
  return applyAffine(designMmFromUv(zone, designSize), uv);
}

/** The panel outline in design millimeters (for clipping and guides in the 2D editor). */
export function zoneOutlineMm(zone: PrintZone, designSize: Size2): Point2[] {
  return scalePolygon(zone.outline, designSize);
}

/**
 * Which zone of the model is under a UV coordinate (from a 3D raycast hit)?
 * Hems count as part of their valance.
 */
export function findZoneAtUv(zones: readonly PrintZone[], uv: Point2): PrintZone | undefined {
  return zones.find((zone) => zone.printPolygons.some((polygon) => pointInPolygon(uv, polygon)));
}
