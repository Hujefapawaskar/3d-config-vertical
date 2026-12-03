import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import { toast } from '@/ui/toast';

/**
 * Confirms a change that touched several elements or panels (copy, clear, apply colour)
 * with an Undo action. Undo only reverts THIS change: if the design changed since, the
 * customer is pointed to the regular undo instead of silently losing newer edits.
 */
export function notifyWithUndo(store: ConfiguratorStore, title: string, description?: string): void {
  const result = store.getState().configuration;
  toast.show({
    tone: 'success',
    title,
    description,
    action: {
      label: 'Undo',
      onClick: () => {
        const { configuration, actions } = store.getState();
        if (configuration !== result) {
          toast.info("Can't undo from here", 'You have made other changes since. Use Undo (Ctrl+Z) instead.');
          return;
        }
        actions.undo();
      },
    },
  });
}
