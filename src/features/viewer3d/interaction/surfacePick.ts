import { topmostLayerAt } from '@/core/geometry/layerGeometry';
import { findZoneAtUv, uvToDesignPoint, zoneDesignSize } from '@/core/geometry/sectionSpace';
import type { Configuration, Layer } from '@/core/model/configuration';
import type { ModelDefinition, Point2, PrintZone, Size2 } from '@/core/model/product';
import { getLayerBox } from '@/core/rendering/drawLayer';

/** What lies under a point of the print fabric, in the panel's own design space. */
export interface SurfacePick {
  zone: PrintZone;
  /** Design size of the panel in millimetres. */
  size: Size2;
  /** The picked point in design millimetres. */
  point: Point2;
  /** Topmost unlocked element under the point. */
  layer: Layer | undefined;
}

/** Resolves a UV coordinate of a raycast hit to panel, design point and element. */
export function pickSurface(
  model: ModelDefinition,
  sections: Configuration['sections'],
  uv: Point2,
): SurfacePick | null {
  const zone = findZoneAtUv(model.zones.sections, uv);
  if (!zone) return null;
  const size = zoneDesignSize(zone, model);
  const point = uvToDesignPoint(zone, size, uv);
  const layer = topmostLayerAt(sections[zone.id]?.layers ?? [], point, getLayerBox);
  return { zone, size, point, layer };
}
