import type { Layer } from '@/core/model/configuration';
import { formatLength, formatSize, type LengthUnit } from '@/lib/units';

/** Secondary line of an element in the list, e.g. `Montserrat · 7.1" high` or `23.6" × 11.8"`. */
export function describeElement(layer: Layer, unit: LengthUnit): string {
  const detail =
    layer.type === 'text'
      ? `${layer.fontFamily} · ${formatLength(layer.fontSize, unit)} high`
      : formatSize(layer, unit);
  return layer.locked ? `${detail} · Locked` : detail;
}
