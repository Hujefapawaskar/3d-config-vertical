import type { OptionEffects } from '@/core/model/product';

type FrameEffect = NonNullable<OptionEffects['frame']>;
type FinishKind = NonNullable<FrameEffect['finish']>;

/** How the frame is drawn – plain numbers, so a change of finish can be animated. */
export interface FrameLook {
  /** Dye (anodized) or paint (powder coat) colour, hex. */
  tint: string;
  /** 0 = dye over the bare metal (anodized), 1 = opaque paint replacing it (powder coat). */
  coat: number;
  /** Surface of the paint (ignored while `coat` is 0). */
  roughness: number;
  metalness: number;
  /** 1 = solid frame; lower = the translucent "not included" ghost. */
  opacity: number;
}

/**
 * Surface per finish, tuned under the studio lighting: anodizing keeps the modelled
 * aluminium (white dye = the original look); powder coat is a satin, barely metallic paint.
 */
const FINISHES: Record<FinishKind, Pick<FrameLook, 'coat' | 'roughness' | 'metalness'>> = {
  anodized: { coat: 0, roughness: 0.5, metalness: 1 },
  'powder-coat': { coat: 1, roughness: 0.52, metalness: 0.12 },
};

const GHOST_OPACITY = 0.16;

export function frameLook({
  included = true,
  tint = '#ffffff',
  finish = 'anodized',
}: FrameEffect = {}): FrameLook {
  return { tint, ...FINISHES[finish], opacity: included ? 1 : GHOST_OPACITY };
}
