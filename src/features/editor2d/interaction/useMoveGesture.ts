import type Konva from 'konva';
import { useEffect, useMemo, useRef } from 'react';
import { polygonCentroid } from '@/core/geometry/polygon';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { requestTextEdit } from '@/features/editor2d/events';
import { findLayer } from '@/features/editor2d/selectors';
import type { PanelShape } from '@/features/editor2d/stage/artwork';
import type { ViewStore } from '@/features/editor2d/view/viewController';
import { constrainCenter, panelSnapTargets, sameGuides, type SnapGuide } from './snapping';

/** Snap distance on screen, converted to millimetres at the current zoom. */
const SNAP_DISTANCE_PX = 6;

type KonvaDragEvent = Konva.KonvaEventObject<DragEvent>;

/** Event handlers shared by every element proxy (the proxy's id is the layer id). */
export interface ProxyHandlers {
  onPointerDown(event: Konva.KonvaEventObject<PointerEvent>): void;
  onDragStart(event: KonvaDragEvent): void;
  onDragMove(event: KonvaDragEvent): void;
  onDragEnd(event: KonvaDragEvent): void;
  onDblClick(event: Konva.KonvaEventObject<MouseEvent>): void;
  onDblTap(event: Konva.KonvaEventObject<TouchEvent>): void;
}

interface MoveGestureOptions {
  sectionId: string;
  panel: PanelShape;
  view: ViewStore;
  onSnapGuidesChange(guides: SnapGuide[]): void;
}

/**
 * Select, drag and double-click behaviour of the element proxies. A drag is ONE undo step:
 * beginInteraction → transient updates every frame → endInteraction. The centre stays in the
 * panel's bounding box and snaps to the centre line and the panel's centroid.
 */
export function useMoveGesture({
  sectionId,
  panel,
  view,
  onSnapGuidesChange,
}: MoveGestureOptions): ProxyHandlers {
  const store = useConfiguratorStoreApi();
  const dragging = useRef(false);
  const shownGuides = useRef<SnapGuide[]>([]);

  // A proxy unmounted mid-drag (e.g. the panel switched) must not leave the interaction open.
  useEffect(
    () => () => {
      if (dragging.current) store.getState().actions.endInteraction();
    },
    [store],
  );

  return useMemo(() => {
    const targets = panelSnapTargets(panel.size, polygonCentroid(panel.outline));

    const showGuides = (guides: SnapGuide[]) => {
      if (sameGuides(guides, shownGuides.current)) return;
      shownGuides.current = guides;
      onSnapGuidesChange(guides);
    };

    const editText = (node: Konva.Node) => {
      const layer = findLayer(store.getState().configuration, sectionId, node.id());
      if (layer?.type === 'text') requestTextEdit({ sectionId, layerId: layer.id });
    };

    return {
      onPointerDown(event) {
        const { ui, actions } = store.getState();
        const layerId = event.target.id();
        if (ui.selectedLayerId !== layerId) actions.selectLayer(layerId);
      },

      onDragStart() {
        dragging.current = true;
        store.getState().actions.beginInteraction('2d');
      },

      onDragMove(event) {
        const node = event.target;
        const tolerance = SNAP_DISTANCE_PX / view.getState().view.scale;
        const { point, guides } = constrainCenter([node.x(), node.y()], panel.size, targets, tolerance);
        const [x, y] = point;
        node.position({ x, y });
        showGuides(guides);
        store.getState().actions.updateLayer(sectionId, node.id(), { x, y }, { transient: true });
      },

      onDragEnd() {
        dragging.current = false;
        showGuides([]);
        store.getState().actions.endInteraction();
      },

      onDblClick: (event) => editText(event.target),
      onDblTap: (event) => editText(event.target),
    };
  }, [store, sectionId, panel, view, onSnapGuidesChange]);
}
