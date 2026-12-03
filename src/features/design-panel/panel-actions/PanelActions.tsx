import { CopyPlus, Eraser } from 'lucide-react';
import { useState } from 'react';
import { useConfigurator, useConfiguratorStoreApi, useSectionContext, useUi } from '@/core/store/hooks';
import { notifyWithUndo } from '@/features/design-panel/notifyWithUndo';
import { CopyDesignDialog } from '@/features/design-panel/panel-actions/CopyDesignDialog';
import { ToolSection } from '@/features/design-panel/ToolSection';
import { Button } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';

/** Whole-panel actions: reuse the design on other panels, or start the panel over. */
export function PanelActions() {
  const store = useConfiguratorStoreApi();
  const sectionId = useUi((ui) => ui.activeSectionId);
  const { section } = useSectionContext(sectionId);
  const elementCount = useConfigurator(
    (state) => state.configuration.sections[sectionId]?.layers.length ?? 0,
  );
  const [dialog, setDialog] = useState<'copy' | 'clear' | null>(null);
  const closeDialog = () => setDialog(null);
  const removed = elementCount === 1 ? 'its element' : `all ${elementCount} elements`;

  const clear = () => {
    store.getState().actions.clearSection(sectionId);
    notifyWithUndo(store, `${section.label} cleared`);
  };

  return (
    <ToolSection title="This panel">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          icon={<CopyPlus aria-hidden className="size-3.5" />}
          onClick={() => setDialog('copy')}
        >
          Copy this design to…
        </Button>
        <Button
          size="sm"
          variant="danger"
          icon={<Eraser aria-hidden className="size-3.5" />}
          disabled={elementCount === 0}
          onClick={() => setDialog('clear')}
        >
          Clear panel
        </Button>
      </div>
      <CopyDesignDialog open={dialog === 'copy'} sourceSectionId={sectionId} onClose={closeDialog} />
      <ConfirmDialog
        open={dialog === 'clear'}
        tone="danger"
        title={`Clear the ${section.label}?`}
        description={`This removes ${removed}. The background colour stays.`}
        confirmLabel="Clear panel"
        onConfirm={clear}
        onClose={closeDialog}
      />
    </ToolSection>
  );
}
