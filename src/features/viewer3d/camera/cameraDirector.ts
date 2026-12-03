import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three';
import { findZone } from '@/core/geometry/sectionSpace';
import type { ModelDefinition } from '@/core/model/product';
import {
  homePose,
  orbitLimits,
  panelPose,
  type CameraPose,
  type Lens,
} from '@/features/viewer3d/camera/framing';
import { gsap, prefersReducedMotion } from '@/ui/motion';

/** The part of OrbitControls the director drives. */
export interface OrbitRig {
  target: Vector3;
  minDistance: number;
  maxDistance: number;
  maxPolarAngle: number;
  update(): void;
}

export interface CameraDirector {
  /** Frames a model's home view: at once for the first model, animated afterwards. */
  showModel(model: ModelDefinition): void;
  /** Flies to a panel, or back to the home view for `null`. */
  focus(sectionId: string | null): void;
  /** After the canvas was resized: re-fits the framing – unless the customer moved the camera. */
  refit(): void;
  /** The customer took the camera: stop any flight and leave their view alone. */
  release(): void;
  dispose(): void;
}

const FLIGHT = { duration: 1.1, ease: 'power3.inOut' } as const;

/** Signed smallest rotation from one azimuth to another, so flights never take the long way round. */
function shortestTurn(from: number, to: number): number {
  return MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
}

/**
 * Owns where the interactive camera looks. Poses come from the model data (bounds and panel
 * anchors), and flights orbit around the target – interpolating distance and angles – so the
 * camera swings around the tent instead of cutting through it.
 */
export function createCameraDirector(
  camera: PerspectiveCamera,
  controls: OrbitRig,
  invalidate: () => void,
): CameraDirector {
  let model: ModelDefinition | null = null;
  let focusedSection: string | null = null;
  let customerMoved = false;
  let flight: gsap.core.Tween | null = null;

  const lens = (): Lens => ({ fovDeg: camera.fov, aspect: camera.aspect });

  function applyLimits(current: ModelDefinition): void {
    const limits = orbitLimits(current, homePose(current, lens()));
    controls.minDistance = limits.minDistance;
    controls.maxDistance = limits.maxDistance;
    controls.maxPolarAngle = limits.maxPolarAngle;
  }

  function framedPose(current: ModelDefinition): CameraPose {
    const zone = focusedSection ? findZone(current, focusedSection) : undefined;
    const pose = zone ? panelPose(zone, lens()) : homePose(current, lens());
    const offset = pose.position.clone().sub(pose.target);
    const distance = MathUtils.clamp(offset.length(), controls.minDistance, controls.maxDistance);
    return {
      target: pose.target,
      position: pose.target.clone().addScaledVector(offset.normalize(), distance),
    };
  }

  function jump(pose: CameraPose): void {
    controls.target.copy(pose.target);
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);
    controls.update();
    invalidate();
  }

  function fly(pose: CameraPose): void {
    const fromTarget = controls.target.clone();
    const from = new Spherical().setFromVector3(camera.position.clone().sub(fromTarget));
    const to = new Spherical().setFromVector3(pose.position.clone().sub(pose.target));
    const turn = shortestTurn(from.theta, to.theta);
    const offset = new Vector3();
    const progress = { t: 0 };
    flight = gsap.to(progress, {
      t: 1,
      ...FLIGHT,
      onUpdate: () => {
        const { t } = progress;
        controls.target.lerpVectors(fromTarget, pose.target, t);
        offset.setFromSphericalCoords(
          MathUtils.lerp(from.radius, to.radius, t),
          MathUtils.lerp(from.phi, to.phi, t),
          from.theta + turn * t,
        );
        camera.position.copy(controls.target).add(offset);
        camera.lookAt(controls.target);
        invalidate();
      },
      onComplete: () => {
        flight = null;
      },
    });
  }

  function frame({ animate }: { animate: boolean }): void {
    if (!model) return;
    flight?.kill();
    flight = null;
    customerMoved = false;
    const pose = framedPose(model);
    if (animate && !prefersReducedMotion()) fly(pose);
    else jump(pose);
  }

  return {
    showModel(next) {
      const firstModel = model === null;
      model = next;
      focusedSection = null;
      applyLimits(next);
      frame({ animate: !firstModel });
    },
    focus(sectionId) {
      focusedSection = sectionId;
      frame({ animate: true });
    },
    refit() {
      if (!model) return;
      applyLimits(model);
      if (!customerMoved && !flight) frame({ animate: false });
    },
    release() {
      flight?.kill();
      flight = null;
      customerMoved = true;
    },
    dispose() {
      flight?.kill();
    },
  };
}
