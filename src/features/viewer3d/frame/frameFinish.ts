import { Color, type Mesh, type MeshStandardMaterial } from 'three';
import { installFinishShader } from '@/features/viewer3d/frame/finishShader';
import type { FrameLook } from '@/features/viewer3d/frame/frameLook';
import { VIEW_ONLY_LAYER } from '@/features/viewer3d/scene/layers';
import { gsap } from '@/ui/motion';

/** Everything that changes between looks, as numbers GSAP can interpolate (tint in linear RGB). */
interface FrameState {
  r: number;
  g: number;
  b: number;
  coat: number;
  roughness: number;
  metalness: number;
  opacity: number;
}

export interface FrameFinish {
  /** Shows `look`; `onChange` runs whenever the frame looks different (request a frame). */
  apply(look: FrameLook, options: { animate: boolean; onChange: () => void }): void;
  dispose(): void;
}

const TRANSITION = { duration: 0.6, ease: 'power2.inOut' } as const;

/**
 * Drives the frame material: the finish through shader uniforms, "not included" as a
 * translucent ghost moved to a layer the contact shadow ignores.
 */
export function createFrameFinish(material: MeshStandardMaterial, meshes: readonly Mesh[]): FrameFinish {
  const uniforms = installFinishShader(material);
  const state: FrameState = { r: 1, g: 1, b: 1, coat: 0, roughness: 0.5, metalness: 1, opacity: 1 };
  const tint = new Color();
  let tween: gsap.core.Tween | null = null;

  function sync(): void {
    uniforms.finishTint.value.setRGB(state.r, state.g, state.b);
    uniforms.finishCoat.value = state.coat;
    uniforms.finishRoughness.value = state.roughness;
    uniforms.finishMetalness.value = state.metalness;
    material.opacity = state.opacity;
  }

  function setTranslucent(translucent: boolean): void {
    if (material.transparent === translucent) return;
    material.transparent = translucent;
    material.depthWrite = !translucent;
    material.needsUpdate = true;
  }

  return {
    apply(look, { animate, onChange }) {
      tween?.kill();
      const ghost = look.opacity < 1;
      meshes.forEach((mesh) => mesh.layers.set(ghost ? VIEW_ONLY_LAYER : 0));
      // Stays translucent until a solid frame has fully faded back in.
      setTranslucent(ghost || state.opacity < 1);

      tint.set(look.tint);
      const { coat, roughness, metalness, opacity } = look;
      const next: FrameState = { r: tint.r, g: tint.g, b: tint.b, coat, roughness, metalness, opacity };
      const settle = () => {
        if (!ghost) setTranslucent(false);
        onChange();
      };
      if (!animate) {
        Object.assign(state, next);
        sync();
        settle();
        return;
      }
      tween = gsap.to(state, {
        ...next,
        ...TRANSITION,
        onUpdate: () => {
          sync();
          onChange();
        },
        onComplete: settle,
      });
    },
    dispose() {
      tween?.kill();
    },
  };
}
