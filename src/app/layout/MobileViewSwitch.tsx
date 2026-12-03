import { Box, Square } from 'lucide-react';
import { useConfiguratorActions, useUi } from '@/core/store/hooks';
import { SegmentedControl, type SegmentedOption } from '@/ui/SegmentedControl';

type MobileView = '3d' | '2d';

const MOBILE_VIEWS: readonly SegmentedOption<MobileView>[] = [
  { value: '3d', label: '3D', icon: <Box aria-hidden="true" className="size-3.5" /> },
  { value: '2d', label: '2D', icon: <Square aria-hidden="true" className="size-3.5" /> },
];

/** 3D | 2D switch overlaid on the mobile stage, where there is no room for 'split' (shown as 3D). */
export function MobileViewSwitch({ className }: { className?: string }) {
  const view: MobileView = useUi((ui) => (ui.viewMode === '2d' ? '2d' : '3d'));
  const actions = useConfiguratorActions();
  return (
    <SegmentedControl
      label="Preview mode"
      size="sm"
      variant="floating"
      options={MOBILE_VIEWS}
      value={view}
      onChange={actions.setViewMode}
      className={className}
    />
  );
}
