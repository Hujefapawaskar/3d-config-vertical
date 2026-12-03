import { Box3, MathUtils, Sphere, Vector3 } from 'three';
import { polygonBounds, polygonCentroid } from '@/core/geometry/polygon';
import type { ModelDefinition, PrintZone } from '@/core/model/product';
import type { ViewPreset } from '@/features/viewer3d/viewerApi';

/**
 * Camera framing, as pure geometry on the model's generated bounds and print zones
 * (model axes: +Y up, front = +Z, right = +X, metres).
 */

/** Azimuth 0° = seen from the front (+Z), 90° = from the right (+X); elevation 0° = level. */
export type ViewAngles = Pick<ViewPreset, 'azimuthDeg' | 'elevationDeg'>;

export interface CameraPose {
  position: Vector3;
  target: Vector3;
}

/** The perspective the pose is framed for. */
export interface Lens {
  fovDeg: number;
  aspect: number;
}

export interface OrbitLimits {
  minDistance: number;
  maxDistance: number;
  maxPolarAngle: number;
}

/** The opening shot: a front-left three-quarter view from slightly above. */
const HOME_VIEW: ViewAngles = { azimuthDeg: -35, elevationDeg: 13 };
/** Share of the half-frame left free around the whole product. */
const PRODUCT_MARGIN = 0.1;
/** Breathing room around a framed panel. */
const PANEL_MARGIN = 1.3;
/** Panels are faced along their normal – roof peaks from no higher than a visitor sees them. */
const PANEL_ELEVATION = { min: MathUtils.degToRad(6), max: MathUtils.degToRad(36) };
/** Metres the camera always keeps above the ground. */
const GROUND_CLEARANCE = 0.2;
const WORLD_UP = new Vector3(0, 1, 0);

export function modelBox(model: ModelDefinition): Box3 {
  const { min, max } = model.zones.bounds;
  return new Box3(new Vector3(...min), new Vector3(...max));
}

/** Unit vector from the target towards the camera. */
export function viewDirection({ azimuthDeg, elevationDeg }: ViewAngles): Vector3 {
  const azimuth = MathUtils.degToRad(azimuthDeg);
  const elevation = MathUtils.degToRad(elevationDeg);
  return new Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  );
}

function boxCorners({ min, max }: Box3): Vector3[] {
  const corners: Vector3[] = [];
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) corners.push(new Vector3(x, y, z));
    }
  }
  return corners;
}

/**
 * Distance from the box centre at which a camera looking back along `direction` sees all
 * eight corners with `margin` of the half-frame to spare. Exact for the corners – much
 * tighter than a bounding sphere – so the product fills the frame at any aspect ratio.
 */
function fitDistance(box: Box3, direction: Vector3, lens: Lens, margin: number): number {
  const center = box.getCenter(new Vector3());
  const right = new Vector3().crossVectors(WORLD_UP, direction);
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
  right.normalize();
  const up = new Vector3().crossVectors(direction, right);
  const tanHalfV = Math.tan(MathUtils.degToRad(lens.fovDeg) / 2) * (1 - margin);
  const tanHalfH = tanHalfV * lens.aspect;
  let distance = 0;
  for (const corner of boxCorners(box)) {
    const offset = corner.sub(center);
    const depth = offset.dot(direction);
    const horizontal = depth + Math.abs(offset.dot(right)) / tanHalfH;
    const vertical = depth + Math.abs(offset.dot(up)) / tanHalfV;
    distance = Math.max(distance, horizontal, vertical);
  }
  return distance;
}

/** The whole product seen from `view`, centred and filling the frame. */
export function productPose(model: ModelDefinition, view: ViewAngles, lens: Lens): CameraPose {
  const box = modelBox(model);
  const target = box.getCenter(new Vector3());
  const direction = viewDirection(view);
  const distance = fitDistance(box, direction, lens, PRODUCT_MARGIN);
  return { target, position: target.clone().addScaledVector(direction, distance) };
}

export function homePose(model: ModelDefinition, lens: Lens): CameraPose {
  return productPose(model, HOME_VIEW, lens);
}

/**
 * One printed panel facing the camera and filling most of the frame. The panel axes are
 * those of the print-zone extraction: up = world up projected onto the panel, right = up × normal.
 */
export function panelPose(zone: PrintZone, lens: Lens): CameraPose {
  const normal = new Vector3(...zone.anchor.normal).normalize();
  const up = WORLD_UP.clone().addScaledVector(normal, -normal.y);
  if (up.lengthSq() < 1e-8) up.set(0, 0, -1);
  up.normalize();
  const right = new Vector3().crossVectors(up, normal);

  // The anchor is the panel's centroid; aiming at the centre of its outline's bounds keeps
  // a triangular peak centred in the frame (design y grows downwards, hence -up).
  const [centroidX, centroidY] = polygonCentroid(zone.outline);
  const bounds = polygonBounds(zone.outline);
  const { width, height } = zone.size;
  const target = new Vector3(...zone.anchor.position)
    .addScaledVector(right, ((bounds.minX + bounds.maxX) / 2 - centroidX) * width)
    .addScaledVector(up, -((bounds.minY + bounds.maxY) / 2 - centroidY) * height);

  const halfWidth = ((bounds.maxX - bounds.minX) / 2) * width;
  const halfHeight = ((bounds.maxY - bounds.minY) / 2) * height;
  const tanHalfV = Math.tan(MathUtils.degToRad(lens.fovDeg) / 2);
  const distance = Math.max(halfWidth / (tanHalfV * lens.aspect), halfHeight / tanHalfV) * PANEL_MARGIN;

  const elevation = MathUtils.clamp(Math.asin(normal.y), PANEL_ELEVATION.min, PANEL_ELEVATION.max);
  const heading = new Vector3(normal.x, 0, normal.z);
  if (heading.lengthSq() < 1e-8) heading.set(0, 0, 1);
  const direction = heading.normalize().multiplyScalar(Math.cos(elevation)).setY(Math.sin(elevation));
  return { target, position: target.clone().addScaledVector(direction, distance) };
}

/**
 * Orbit limits relative to the model: close enough to inspect the print, far enough to see
 * the whole product, and low enough to look under the canopy without going below ground.
 */
export function orbitLimits(model: ModelDefinition, home: CameraPose): OrbitLimits {
  const box = modelBox(model);
  const radius = box.getBoundingSphere(new Sphere()).radius;
  const maxDistance = Math.max(radius * 4, home.position.distanceTo(home.target) * 1.5);
  const headroom = MathUtils.clamp((home.target.y - box.min.y - GROUND_CLEARANCE) / maxDistance, 0, 1);
  return { minDistance: radius * 0.8, maxDistance, maxPolarAngle: Math.PI / 2 + Math.asin(headroom) };
}
