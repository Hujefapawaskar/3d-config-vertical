import { PanelBackground } from '@/features/design-panel/background/PanelBackground';
import { AddElements } from '@/features/design-panel/elements/AddElements';
import { ElementList } from '@/features/design-panel/elements/ElementList';
import { PanelActions } from '@/features/design-panel/panel-actions/PanelActions';
import { PanelPicker } from '@/features/design-panel/picker/PanelPicker';
import { ElementProperties } from '@/features/design-panel/properties/ElementProperties';
import { RateCardNote } from '@/features/design-panel/RateCardNote';

/**
 * The Design step of the sidebar: pick a panel, colour it, add text and logos, then edit
 * the selected element. Every block reads its own narrow slice of the store and changes it
 * only through store actions, so the 2D editor and the 3D preview follow instantly.
 */
export function DesignStepPanel() {
  return (
    <div className="divide-line flex min-w-0 flex-col divide-y *:py-5 *:first:pt-0 *:last:pb-0">
      <PanelPicker />
      <PanelBackground />
      <AddElements />
      <ElementList />
      <ElementProperties />
      <PanelActions />
      <RateCardNote />
    </div>
  );
}
