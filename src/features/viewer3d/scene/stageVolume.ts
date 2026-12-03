import type { ProductDefinition } from '@/core/model/product';

/** The space the studio ground has to cover, in metres. */
export interface StageVolume {
  /** Side of the square ground area centred under the product, with room for soft edges. */
  extent: number;
  /** Height of the tallest model. */
  height: number;
}

/** How far the ground reaches past the largest footprint, so soft edges never look cut off. */
const GROUND_REACH = 2.4;

/**
 * Sized for the largest model of the product, not the one on screen: switching sizes then
 * never recreates the ground's geometry or the shadow's render targets.
 */
export function stageVolume(product: ProductDefinition): StageVolume {
  const bounds = Object.values(product.models).map((model) => model.zones.bounds);
  const footprint = Math.max(...bounds.map(({ min, max }) => Math.max(max[0] - min[0], max[2] - min[2])));
  const height = Math.max(...bounds.map(({ min, max }) => max[1] - min[1]));
  return { extent: footprint * GROUND_REACH, height };
}
