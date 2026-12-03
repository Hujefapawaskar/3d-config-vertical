import { Redo2, Undo2 } from 'lucide-react';
import { useConfiguratorActions, useHistoryAvailability } from '@/core/store/hooks';
import { IconButton } from '@/ui/Button';
import { ariaShortcut, shortcutLabel } from '@/ui/shortcuts';
import { Tooltip } from '@/ui/Tooltip';

const UNDO_SHORTCUT = 'Mod+Z';
const REDO_SHORTCUT = 'Mod+Shift+Z';

/** Undo / redo buttons. The same shortcuts work everywhere (global editor shortcuts). */
export function HistoryControls() {
  const { canUndo, canRedo } = useHistoryAvailability();
  const actions = useConfiguratorActions();

  return (
    <div role="group" aria-label="History" className="flex items-center">
      <Tooltip content="Undo" shortcut={shortcutLabel(UNDO_SHORTCUT)}>
        {/* title={undefined}: the styled tooltip replaces the native one. */}
        <IconButton
          label="Undo"
          title={undefined}
          aria-keyshortcuts={ariaShortcut(UNDO_SHORTCUT)}
          disabled={!canUndo}
          onClick={() => actions.undo()}
        >
          <Undo2 aria-hidden="true" className="size-[18px]" />
        </IconButton>
      </Tooltip>
      <Tooltip content="Redo" shortcut={shortcutLabel(REDO_SHORTCUT)}>
        <IconButton
          label="Redo"
          title={undefined}
          aria-keyshortcuts={ariaShortcut(REDO_SHORTCUT)}
          disabled={!canRedo}
          onClick={() => actions.redo()}
        >
          <Redo2 aria-hidden="true" className="size-[18px]" />
        </IconButton>
      </Tooltip>
    </div>
  );
}
