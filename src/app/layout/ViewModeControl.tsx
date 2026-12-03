import { Box, Rows2, Square } from 'lucide-react';
import type { ViewMode } from '@/core/store/configuratorStore';
import { useConfiguratorActions, useUi } from '@/core/store/hooks';
import { SegmentedControl, type SegmentedOption } from '@/ui/SegmentedControl';

const VIEW_MODES: readonly SegmentedOption<ViewMode>[] = [
  { value: 'split', label: 'Split', icon: <Rows2 aria-hidden="true" className="size-4" /> },
  { value: '3d', label: '3D', icon: <Box aria-hidden="true" className="size-4" /> },
  { value: '2d', label: '2D', icon: <Square aria-hidden="true" className="size-4" /> },
];

/** Desktop view switch: 3D above 2D, 3D only, or 2D with a picture-in-picture 3D preview. */
export function ViewModeControl({ className }: { className?: string }) {
  const viewMode = useUi((ui) => ui.viewMode);
  const actions = useConfiguratorActions();
  return (
    <SegmentedControl
      label="View mode"
      options={VIEW_MODES}
      value={viewMode}
      onChange={actions.setViewMode}
      className={className}
    />
  );
}
