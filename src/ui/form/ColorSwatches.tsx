import { Check } from 'lucide-react';
import { useId } from 'react';
import { normalizeHex, readableTextColor } from '@/lib/color';
import { cn } from '@/ui/cn';
import { colorName } from '@/ui/form/colorName';
import { fieldLabelClass } from '@/ui/form/styles';
import { useRadioGroup } from '@/ui/form/useRadioGroup';

export interface ColorSwatchesProps {
  label: string;
  colors: readonly string[];
  value: string;
  /** Called only when a different colour is chosen. */
  onChange: (color: string) => void;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Quick-pick colours as a radio group: one tab stop, arrow keys move between swatches. */
export function ColorSwatches({
  label,
  colors,
  value,
  onChange,
  hideLabel = false,
  disabled,
  className,
}: ColorSwatchesProps) {
  const labelId = useId();
  const current = normalizeHex(value);
  const checkedIndex = colors.findIndex((color) => normalizeHex(color) === current);
  const itemProps = useRadioGroup(colors.length, checkedIndex, (index) => {
    if (index !== checkedIndex) onChange(colors[index]);
  });
  const names = colors.map(colorName);

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={labelId} className={cn(fieldLabelClass, hideLabel && 'sr-only')}>
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {colors.map((color, index) => {
          const checked = index === checkedIndex;
          const name = names[index];
          const code = color.toUpperCase();
          // The code tells apart two swatches that would otherwise share a name.
          const unique = names.indexOf(name) === names.lastIndexOf(name);
          return (
            <button
              key={color}
              type="button"
              disabled={disabled}
              aria-label={unique ? name : `${name} ${code}`}
              title={`${name} · ${code}`}
              style={{ backgroundColor: color }}
              className={cn(
                'grid size-7 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(15_23_42/0.14)]',
                'transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50',
                'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-4',
                checked && 'ring-accent ring-offset-surface ring-2 ring-offset-2',
              )}
              {...itemProps(index)}
            >
              {checked && (
                <Check
                  aria-hidden
                  strokeWidth={3}
                  className="size-3.5"
                  style={{ color: readableTextColor(color) }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
