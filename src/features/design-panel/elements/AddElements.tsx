import { Type } from 'lucide-react';
import { useId } from 'react';
import { useConfiguratorStoreApi, useProduct, useUi } from '@/core/store/hooks';
import { requestTextEdit } from '@/features/editor2d/events';
import { PendingUploadList } from '@/features/uploads/PendingUploadList';
import { freeSlots, notifyPanelFull } from '@/features/uploads/uploadImages';
import { describeUploadLimits } from '@/features/uploads/uploadLimits';
import { UploadDropTile } from '@/features/uploads/UploadDropTile';
import { ToolSection } from '@/features/design-panel/ToolSection';
import { cn } from '@/ui/cn';

/** "Add text" and "Upload logo" for the edited panel. */
export function AddElements() {
  const store = useConfiguratorStoreApi();
  const product = useProduct();
  const sectionId = useUi((ui) => ui.activeSectionId);
  const limitsId = useId();

  const addText = () => {
    const { maxLayersPerSection } = product.design;
    const layerId = freeSlots(store, sectionId) > 0 ? store.getState().actions.addTextLayer(sectionId) : null;
    if (!layerId) {
      notifyPanelFull(maxLayersPerSection);
      return;
    }
    // The new text is selected; asking for a text edit focuses its field, ready to type.
    requestTextEdit({ sectionId, layerId });
  };

  return (
    <ToolSection title="Add to this panel">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={addText}
          className={cn(
            'border-line bg-surface flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border px-3 py-3',
            'hover:border-accent hover:bg-accent-soft/60 text-center shadow-xs transition-colors',
            'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2',
          )}
        >
          <Type aria-hidden className="text-accent size-6" />
          <span className="text-ink text-sm font-semibold">Add text</span>
          <span className="text-ink-muted text-xs">Names, slogans, URLs</span>
        </button>
        <UploadDropTile sectionId={sectionId} aria-describedby={limitsId} />
      </div>
      <p id={limitsId} className="text-ink-muted text-xs">
        {describeUploadLimits(product.design.upload)}. You can also drop images onto the preview.
      </p>
      <PendingUploadList />
    </ToolSection>
  );
}
