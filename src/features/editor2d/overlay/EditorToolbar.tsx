import { RulerDimensionLine, Scan, ZoomIn, ZoomOut } from 'lucide-react';
import { useStore } from 'zustand';
import { useConfiguratorActions, useUi } from '@/core/store/hooks';
import type { ViewController } from '@/features/editor2d/view/viewController';
import { zoomLevel } from '@/features/editor2d/view/viewController';
import { MAX_ZOOM, MIN_ZOOM } from '@/features/editor2d/view/viewTransform';
import type { LengthUnit } from '@/lib/units';
import { IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';

const ZOOM_STEP = 1.25;
/** Tolerance when comparing the zoom level with its limits. */
const LIMIT_EPSILON = 1e-3;

const UNITS: ReadonlyArray<{ unit: LengthUnit; name: string }> = [
  { unit: 'in', name: 'Inches' },
  { unit: 'cm', name: 'Centimetres' },
];

/** View controls: zoom, fit, guides and measurement unit. */
export function EditorToolbar({ controller }: { controller: ViewController }) {
  const { store } = controller;
  const zoomPercent = useStore(store, (state) => Math.round(zoomLevel(state) * 100));
  const atMinZoom = useStore(store, (state) => zoomLevel(state) <= MIN_ZOOM + LIMIT_EPSILON);
  const atMaxZoom = useStore(store, (state) => zoomLevel(state) >= MAX_ZOOM - LIMIT_EPSILON);
  const showGuides = useUi((ui) => ui.showGuides);
  const { setShowGuides } = useConfiguratorActions();

  return (
    <div
      role="group"
      aria-label="Canvas view"
      className="bg-surface/90 shadow-panel ring-line pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-xl p-1 ring-1 backdrop-blur"
    >
      {/* Narrow editors keep pinch/wheel zoom and Fit; the step buttons need the room. */}
      <div className="hidden items-center @md:flex">
        <IconButton
          size="sm"
          label="Zoom out"
          disabled={atMinZoom}
          onClick={() => controller.zoomBy(1 / ZOOM_STEP)}
        >
          <ZoomOut className="size-4" aria-hidden />
        </IconButton>
        <output
          aria-label="Zoom level"
          className="text-ink-muted w-11 text-center text-xs font-medium tabular-nums"
        >
          {zoomPercent}%
        </output>
        <IconButton
          size="sm"
          label="Zoom in"
          disabled={atMaxZoom}
          onClick={() => controller.zoomBy(ZOOM_STEP)}
        >
          <ZoomIn className="size-4" aria-hidden />
        </IconButton>
      </div>
      <IconButton size="sm" label="Fit panel to view" onClick={controller.fit}>
        <Scan className="size-4" aria-hidden />
      </IconButton>
      <span className="bg-line mx-0.5 h-5 w-px" aria-hidden />
      <IconButton
        size="sm"
        label="Guides and dimensions"
        active={showGuides}
        aria-pressed={showGuides}
        onClick={() => setShowGuides(!showGuides)}
      >
        <RulerDimensionLine className="size-4" aria-hidden />
      </IconButton>
      <UnitToggle />
    </div>
  );
}

function UnitToggle() {
  const unit = useUi((ui) => ui.unit);
  const { setUnit } = useConfiguratorActions();
  return (
    <div role="group" aria-label="Measurement unit" className="bg-canvas ml-0.5 flex rounded-lg p-0.5">
      {UNITS.map((option) => (
        <button
          key={option.unit}
          type="button"
          aria-label={`${option.name} (${option.unit})`}
          aria-pressed={unit === option.unit}
          title={option.name}
          onClick={() => setUnit(option.unit)}
          className={cn(
            'h-7 min-w-8 rounded-md px-1.5 text-xs font-semibold transition-colors',
            'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-1',
            unit === option.unit ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
          )}
        >
          {option.unit}
        </button>
      ))}
    </div>
  );
}
