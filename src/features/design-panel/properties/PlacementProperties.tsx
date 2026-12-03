import { AlignCenterVertical, Crosshair, RotateCw } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { Layer } from '@/core/model/configuration';
import type { Point2, Size2 } from '@/core/model/product';
import { LENGTH_FIELD } from '@/features/design-panel/properties/lengthField';
import type { LayerEditor } from '@/features/design-panel/properties/useLayerEditor';
import { mmToUnit, unitToMm, type LengthUnit } from '@/lib/units';
import { Button } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { NumberField, SliderField } from '@/ui/form';

/** Closer than this (mm) to the target, an element counts as centred. */
const CENTRED_TOLERANCE_MM = 0.5;

interface PlacementPropertiesProps {
  layer: Layer;
  editor: LayerEditor;
  unit: LengthUnit;
  /** Panel size (mm) – positions stay within it. */
  panelSize: Size2;
  /** Centroid of the panel's printable shape (mm): its visual centre, also on triangular peaks. */
  panelCentre: Point2;
}

/** Position, rotation and opacity – shared by every element type. */
export function PlacementProperties({
  layer,
  editor,
  unit,
  panelSize,
  panelCentre,
}: PlacementPropertiesProps) {
  const length = LENGTH_FIELD[unit];
  const [centreX, centreY] = panelCentre;
  const centredX = Math.abs(layer.x - centreX) < CENTRED_TOLERANCE_MM;
  const centred = centredX && Math.abs(layer.y - centreY) < CENTRED_TOLERANCE_MM;
  const rotation = normalizeDegrees(layer.rotation);

  const lengthField = (axis: 'x' | 'y', label: string, panelLength: number) => (
    <NumberField
      label={label}
      value={mmToUnit(layer[axis], unit)}
      min={0}
      max={mmToUnit(panelLength, unit)}
      step={length.step}
      precision={length.precision}
      suffix={length.suffix}
      {...editor.field((value: number) =>
        axis === 'x' ? { x: unitToMm(value, unit) } : { y: unitToMm(value, unit) },
      )}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          {lengthField('x', 'Position · from left', panelSize.width)}
          {lengthField('y', 'Position · from top', panelSize.height)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            icon={<AlignCenterVertical aria-hidden className="size-3.5" />}
            disabled={centredX}
            onClick={() => editor.commit({ x: centreX })}
          >
            Centre horizontally
          </Button>
          <Button
            size="sm"
            icon={<Crosshair aria-hidden className="size-3.5" />}
            disabled={centred}
            onClick={() => editor.commit({ x: centreX, y: centreY })}
          >
            Centre on panel
          </Button>
        </div>
      </div>

      <SliderField
        label="Rotation"
        value={rotation}
        min={-180}
        max={180}
        formatValue={(value) => `${value}°`}
        hideValue
        labelAccessory={
          <>
            <QuickButton
              aria-label="Reset rotation to 0°"
              disabled={rotation === 0}
              onClick={() => editor.commit({ rotation: 0 })}
            >
              0°
            </QuickButton>
            <QuickButton
              aria-label="Rotate 90° clockwise"
              onClick={() => editor.commit({ rotation: normalizeDegrees(rotation + 90) })}
            >
              <RotateCw aria-hidden className="size-3" />
              90°
            </QuickButton>
          </>
        }
        {...editor.live((value: number) => ({ rotation: value }))}
      >
        <NumberField
          label="Rotation in degrees"
          hideLabel
          className="w-20"
          value={rotation}
          min={-180}
          max={180}
          suffix="°"
          {...editor.field((value: number) => ({ rotation: value }))}
        />
      </SliderField>

      <SliderField
        label="Opacity"
        value={Math.round(layer.opacity * 100)}
        min={0}
        max={100}
        formatValue={(value) => `${value}%`}
        {...editor.live((value: number) => ({ opacity: value / 100 }))}
      />
    </div>
  );
}

/** Any angle as the equivalent one in (−180°, 180°]. */
function normalizeDegrees(degrees: number): number {
  const turned = ((Math.round(degrees) % 360) + 360) % 360;
  return turned > 180 ? turned - 360 : turned;
}

function QuickButton({ className, ...rest }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'border-line bg-surface inline-flex h-7 items-center gap-1 rounded-md border px-2',
        'text-ink enabled:hover:bg-canvas text-xs font-medium transition-colors',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2',
        'disabled:text-ink-subtle disabled:cursor-not-allowed',
        className,
      )}
      {...rest}
    />
  );
}
