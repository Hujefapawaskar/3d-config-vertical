import { Link2 } from 'lucide-react';
import type { ImageAsset, ImageLayer } from '@/core/model/configuration';
import { LENGTH_FIELD } from '@/features/design-panel/properties/lengthField';
import { PrintQualityBadge } from '@/features/design-panel/properties/PrintQualityBadge';
import type { LayerEditor } from '@/features/design-panel/properties/useLayerEditor';
import { mmToUnit, unitToMm, type LengthUnit } from '@/lib/units';
import { NumberField } from '@/ui/form';

interface ImagePropertiesProps {
  layer: ImageLayer;
  asset: ImageAsset | undefined;
  editor: LayerEditor;
  unit: LengthUnit;
  /** Smallest printable edge (mm): the width cannot go below what keeps the short edge printable. */
  minElementMm: number;
}

/** File, print quality and size of an image element. Its height always follows the image's aspect ratio. */
export function ImageProperties({ layer, asset, editor, unit, minElementMm }: ImagePropertiesProps) {
  const length = LENGTH_FIELD[unit];
  const minWidthMm = minElementMm * Math.max(1, layer.width / layer.height);

  return (
    <div className="flex flex-col gap-4">
      {asset && (
        <div className="flex flex-col gap-2">
          <p className="text-ink-muted min-w-0 text-xs">
            <span className="text-ink block truncate text-sm font-medium" title={asset.name}>
              {asset.name}
            </span>
            {describeFile(asset)}
          </p>
          <PrintQualityBadge layer={layer} asset={asset} />
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
        <NumberField
          label="Width"
          value={mmToUnit(layer.width, unit)}
          min={mmToUnit(minWidthMm, unit)}
          step={length.step}
          precision={length.precision}
          suffix={length.suffix}
          {...editor.field((value: number) => ({ width: unitToMm(value, unit) }))}
        />
        <span className="text-ink-subtle grid h-9 place-items-center" title="Proportions are locked">
          <Link2 aria-hidden className="size-4" />
        </span>
        <NumberField
          label="Height"
          readOnly
          value={mmToUnit(layer.height, unit)}
          precision={length.precision}
          suffix={length.suffix}
        />
      </div>
      <p className="text-ink-subtle -mt-2 text-xs">
        Images keep their proportions, so the height follows the width.
      </p>
    </div>
  );
}

/** "PNG · 1600 × 800 px", or "SVG · vector" for resolution-independent artwork. */
function describeFile(asset: ImageAsset): string {
  const type = asset.mimeType
    .replace(/^image\//, '')
    .replace('+xml', '')
    .toUpperCase();
  if (asset.mimeType === 'image/svg+xml') return `${type} · vector`;
  const width = asset.originalWidth ?? asset.width;
  const height = asset.originalHeight ?? asset.height;
  return `${type} · ${width} × ${height} px`;
}
