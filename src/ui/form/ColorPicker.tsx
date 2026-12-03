import { useId } from 'react';
import { cn } from '@/ui/cn';
import { ColorField } from '@/ui/form/ColorField';
import { ColorSwatches } from '@/ui/form/ColorSwatches';
import { fieldLabelClass } from '@/ui/form/styles';
import type { LiveEditProps } from '@/ui/form/useGesture';

export interface ColorPickerProps extends LiveEditProps<string> {
  label: string;
  /** Quick-pick colours shown before the custom field. */
  palette: readonly string[];
  value: string;
  /** A committed colour (swatch, typed hex or closed picker). */
  onChange: (color: string) => void;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Palette swatches plus a custom colour field, as one labelled group. */
export function ColorPicker({
  label,
  palette,
  value,
  onChange,
  hideLabel = false,
  disabled,
  className,
  ...live
}: ColorPickerProps) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className={cn('flex flex-col gap-3', className)}>
      <span id={labelId} className={cn(fieldLabelClass, hideLabel && 'sr-only')}>
        {label}
      </span>
      <ColorSwatches
        label={`${label} presets`}
        hideLabel
        colors={palette}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
      <ColorField label="Custom colour" value={value} onChange={onChange} disabled={disabled} {...live} />
    </div>
  );
}
