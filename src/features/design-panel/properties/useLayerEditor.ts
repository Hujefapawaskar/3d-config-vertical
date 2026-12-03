import { useMemo } from 'react';
import type { LayerPatch } from '@/core/model/configuration';
import { useConfiguratorActions } from '@/core/store/hooks';

/** Callbacks of a continuous control (see LiveEditProps in ui/form). */
export interface LiveBinding<T> {
  onLiveChange: (value: T) => void;
  onGestureStart: () => void;
  onGestureEnd: () => void;
}

/** A continuous control that also commits discrete values (typed numbers, picked colours). */
export interface FieldBinding<T> extends LiveBinding<T> {
  onChange: (value: T) => void;
}

export interface LayerEditor {
  /** A discrete change: one undo step. */
  commit: (patch: LayerPatch) => void;
  /** A live change; call only between onGestureStart and onGestureEnd. */
  preview: (patch: LayerPatch) => void;
  /** Everything previewed between these two calls becomes ONE undo step. */
  onGestureStart: () => void;
  onGestureEnd: () => void;
  /** Binds a control whose gestures preview live and whose discrete values commit. */
  field: <T>(toPatch: (value: T) => LayerPatch) => FieldBinding<T>;
  /** Binds a purely continuous control (a slider). */
  live: <T>(toPatch: (value: T) => LayerPatch) => LiveBinding<T>;
}

/** Store edits of one element, shaped for the form controls. */
export function useLayerEditor(sectionId: string, layerId: string): LayerEditor {
  const actions = useConfiguratorActions();

  return useMemo(() => {
    const commit = (patch: LayerPatch) => actions.updateLayer(sectionId, layerId, patch);
    const preview = (patch: LayerPatch) =>
      actions.updateLayer(sectionId, layerId, patch, { transient: true });
    const onGestureStart = () => actions.beginInteraction('2d');
    const onGestureEnd = () => actions.endInteraction();
    const live = <T>(toPatch: (value: T) => LayerPatch): LiveBinding<T> => ({
      onLiveChange: (value) => preview(toPatch(value)),
      onGestureStart,
      onGestureEnd,
    });
    const field = <T>(toPatch: (value: T) => LayerPatch): FieldBinding<T> => ({
      ...live(toPatch),
      onChange: (value) => commit(toPatch(value)),
    });
    return { commit, preview, onGestureStart, onGestureEnd, field, live };
  }, [actions, sectionId, layerId]);
}
