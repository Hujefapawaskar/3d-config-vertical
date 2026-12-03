import { Color, type MeshStandardMaterial } from 'three';

/** Live shader inputs of the frame finish: changing them never recompiles the program. */
export interface FinishUniforms {
  finishTint: { value: Color };
  finishCoat: { value: number };
  finishRoughness: { value: number };
  finishMetalness: { value: number };
}

const DECLARATIONS = /* glsl */ `
uniform vec3 finishTint;
uniform float finishCoat;
uniform float finishRoughness;
uniform float finishMetalness;
`;

/*
 * Runs once the base colour, roughness and metalness maps are sampled. The frame texture
 * mixes aluminium tubes with plastic parts, so only bright, neutral texels (the bare metal)
 * take the finish: the dark feet, joints and brackets and the coloured buttons stay as
 * modelled. Values are linear, so the thresholds sit far below the sRGB ones.
 */
const APPLY_FINISH = /* glsl */ `
float finishLuma = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
float finishChroma = max( max( diffuseColor.r, diffuseColor.g ), diffuseColor.b )
  - min( min( diffuseColor.r, diffuseColor.g ), diffuseColor.b );
float finishMask = smoothstep( 0.12, 0.3, finishLuma ) * ( 1.0 - smoothstep( 0.06, 0.18, finishChroma ) );
vec3 finishColor = mix( diffuseColor.rgb * finishTint, finishTint, finishCoat );
diffuseColor.rgb = mix( diffuseColor.rgb, finishColor, finishMask );
roughnessFactor = mix( roughnessFactor, finishRoughness, finishMask * finishCoat );
metalnessFactor = mix( metalnessFactor, finishMetalness, finishMask * finishCoat );
`;

/** Patches a (cloned) standard material so its metal parts can be dyed or painted. */
export function installFinishShader(material: MeshStandardMaterial): FinishUniforms {
  const uniforms: FinishUniforms = {
    finishTint: { value: new Color(1, 1, 1) },
    finishCoat: { value: 0 },
    finishRoughness: { value: 0.5 },
    finishMetalness: { value: 1 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${DECLARATIONS}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${APPLY_FINISH}`);
  };
  material.customProgramCacheKey = () => 'frame-finish';
  material.needsUpdate = true;
  return uniforms;
}
