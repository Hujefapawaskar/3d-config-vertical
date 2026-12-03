import type { Size2 } from '@/core/model/product';
import { useUi } from '@/core/store/hooks';
import { formatSize } from '@/lib/units';

/** Which panel is being edited, and its printed size in the customer's unit. */
export function EditorHeader({ label, size }: { label: string; size: Size2 }) {
  const unit = useUi((ui) => ui.unit);
  return (
    <div className="bg-surface/90 shadow-panel ring-line min-w-0 rounded-xl px-3 py-1.5 ring-1 backdrop-blur">
      <p className="font-display text-ink truncate text-sm font-semibold">{label}</p>
      <p className="text-ink-muted truncate text-xs tabular-nums">
        {formatSize(size, unit)}
        <span className="hidden @sm:inline"> print area</span>
      </p>
    </div>
  );
}
