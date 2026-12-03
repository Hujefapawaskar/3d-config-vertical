import { CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { effectiveDpi, printQuality } from '@/core/configuration/printQuality';
import type { ImageAsset, ImageLayer } from '@/core/model/configuration';
import { cn } from '@/ui/cn';

type Tone = 'success' | 'neutral' | 'warning';

const TONES: Record<Tone, { Icon: LucideIcon; className: string }> = {
  success: { Icon: CircleCheck, className: 'bg-success/10 text-success' },
  neutral: { Icon: Info, className: 'bg-canvas text-ink-muted' },
  warning: { Icon: TriangleAlert, className: 'bg-warning/10 text-warning' },
};

interface Assessment {
  tone: Tone;
  label: string;
  advice?: string;
}

/** How sharp the image will print at its current size (vector artwork is always sharp). */
function assessPrint(layer: ImageLayer, asset: ImageAsset): Assessment {
  const dpi = effectiveDpi(layer, asset);
  if (!Number.isFinite(dpi)) return { tone: 'success', label: 'Vector – prints sharp at any size' };
  const shown = `${Math.round(dpi)} DPI`;
  switch (printQuality(dpi)) {
    case 'good':
      return { tone: 'success', label: `Great for print · ${shown}` };
    case 'fair':
      return { tone: 'neutral', label: `Good · ${shown}` };
    case 'poor':
      return {
        tone: 'warning',
        label: `Low resolution – may print blurry · ${shown}`,
        advice: 'Make it smaller, or upload a larger or vector (SVG) file.',
      };
  }
}

/** Print-resolution feedback that updates live while the image is resized. */
export function PrintQualityBadge({ layer, asset }: { layer: ImageLayer; asset: ImageAsset }) {
  const { tone, label, advice } = assessPrint(layer, asset);
  const { Icon, className } = TONES[tone];
  return (
    <div className="flex flex-col gap-1">
      <p
        className={cn(
          'flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
          className,
        )}
      >
        <Icon aria-hidden className="size-3.5 shrink-0" />
        {label}
      </p>
      {advice && <p className="text-ink-muted text-xs">{advice}</p>}
    </div>
  );
}
