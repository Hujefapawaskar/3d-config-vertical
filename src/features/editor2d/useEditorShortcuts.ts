import { useEffect } from 'react';
import { getSectionContext } from '@/core/configuration/sections';
import type { Point2 } from '@/core/model/product';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { clampToPanel } from '@/features/editor2d/interaction/snapping';
import { selectedLayer } from '@/features/editor2d/selectors';
import {
  commandForKey,
  isArrowKey,
  isShortcutBlocked,
  type EditorCommand,
} from '@/features/editor2d/shortcuts';
import { toast } from '@/ui/toast';

/**
 * Global keyboard shortcuts of the design editor (mounted once by the app):
 * Ctrl/Cmd+Z undo · Ctrl/Cmd+Shift+Z or Ctrl+Y redo · Delete/Backspace remove ·
 * Ctrl/Cmd+D duplicate · arrows nudge 5 mm (Shift: 25 mm) · Escape deselect.
 * State is read from the store when a key is pressed, so handlers are never stale.
 */
export function useEditorShortcuts(): void {
  const store = useConfiguratorStoreApi();

  useEffect(() => {
    const nudge = createNudgeSession(store);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const command = commandForKey(event);
      if (!command || isShortcutBlocked(event.target, command)) return;
      if (command.type !== 'nudge') nudge.end();
      const handled =
        command.type === 'nudge' ? nudge.step(event.key, command.delta) : runCommand(store, command);
      if (handled) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (isArrowKey(event.key)) nudge.release(event.key);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', nudge.end);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', nudge.end);
      nudge.end();
    };
  }, [store]);
}

/** Runs a one-shot command; returns false when it does not apply (the key keeps its default). */
function runCommand(store: ConfiguratorStore, command: Exclude<EditorCommand, { type: 'nudge' }>): boolean {
  const state = store.getState();
  const { actions, ui, product } = state;
  const layer = selectedLayer(state);

  switch (command.type) {
    case 'undo':
      actions.undo();
      return true;
    case 'redo':
      actions.redo();
      return true;
    case 'deselect':
      if (!ui.selectedLayerId) return false;
      actions.selectLayer(null);
      return true;
    case 'remove':
      if (!layer || layer.locked) return false;
      actions.removeLayer(ui.activeSectionId, layer.id);
      return true;
    case 'duplicate': {
      if (!layer) return false;
      const count = state.configuration.sections[ui.activeSectionId]?.layers.length ?? 0;
      if (count >= product.design.maxLayersPerSection) {
        toast.info(
          'This panel is full',
          `A panel holds up to ${product.design.maxLayersPerSection} elements.`,
        );
      } else {
        actions.duplicateLayer(ui.activeSectionId, layer.id);
      }
      return true;
    }
  }
}

/**
 * Arrow-key nudging. Holding a key (auto-repeat) or tapping arrows while one is held moves
 * the element live and commits ONE undo step when the last arrow is released.
 */
function createNudgeSession(store: ConfiguratorStore) {
  const held = new Set<string>();
  let active = false;

  const end = () => {
    held.clear();
    if (!active) return;
    active = false;
    store.getState().actions.endInteraction();
  };

  return {
    end,

    step(key: string, [dx, dy]: Point2): boolean {
      const state = store.getState();
      const layer = selectedLayer(state);
      if (!layer || layer.locked) return false;
      if (!active) {
        // A pointer drag owns the element until it ends.
        if (state.ui.interaction) return false;
        state.actions.beginInteraction('2d');
        active = true;
      }
      held.add(key);
      const sectionId = state.ui.activeSectionId;
      const { size } = getSectionContext(state.product, state.configuration.options, sectionId);
      const [x, y] = clampToPanel([layer.x + dx, layer.y + dy], size);
      state.actions.updateLayer(sectionId, layer.id, { x, y }, { transient: true });
      return true;
    },

    release(key: string) {
      held.delete(key);
      if (held.size === 0) end();
    },
  };
}
