import { useConfiguratorActions, useSectionContext, useUi } from '@/core/store/hooks';
import { formatSize, type LengthUnit } from '@/lib/units';
import { ToggleGroup, type ToggleOption } from '@/ui/form';

const UNIT_OPTIONS: readonly ToggleOption<LengthUnit>[] = [
  { value: 'in', label: 'in' },
  { value: 'cm', label: 'cm' },
];

/** The edited panel and its printed size, with the unit every length in the tools uses. */
export function ActivePanelSummary() {
  const actions = useConfiguratorActions();
  const sectionId = useUi((ui) => ui.activeSectionId);
  const unit = useUi((ui) => ui.unit);
  const { section, size } = useSectionContext(sectionId);

  return (
    <div className="bg-canvas flex items-center justify-between gap-3 rounded-lg px-3 py-2">
      {/* Announced when the panel changes from elsewhere, e.g. a click on the 3D model. */}
      <p aria-live="polite" className="text-ink-muted min-w-0 flex-1 text-xs">
        Editing <span className="text-ink font-semibold">{section.label}</span>
        <span className="tabular-nums"> · {formatSize(size, unit)} print area</span>
      </p>
      <ToggleGroup
        label="Units"
        hideLabel
        options={UNIT_OPTIONS}
        value={unit}
        onChange={actions.setUnit}
        className="shrink-0"
      />
    </div>
  );
}
