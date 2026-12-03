import type Konva from 'konva';
import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react';
import { useStore } from 'zustand';
import { usePinchZoom } from './usePinchZoom';
import { useSpacePan } from './useSpacePan';
import type { ViewController, ViewState, ViewStore } from './viewController';
import { clampPan, wheelZoomFactor } from './viewTransform';

type KonvaEvent<E> = Konva.KonvaEventObject<E>;

export interface StageNavigation {
  /** Props for the Konva <Stage>. */
  stageProps: {
    draggable: boolean;
    dragBoundFunc(position: Konva.Vector2d): Konva.Vector2d;
    onWheel(event: KonvaEvent<WheelEvent>): void;
    onDragStart(event: KonvaEvent<DragEvent>): void;
    onDragMove(event: KonvaEvent<DragEvent>): void;
    onDragEnd(event: KonvaEvent<DragEvent>): void;
    onDblClick(event: KonvaEvent<MouseEvent>): void;
    onDblTap(event: KonvaEvent<TouchEvent>): void;
  };
  /** Cursor and touch behaviour of the stage's container. */
  style: CSSProperties;
  /** Space is held over the canvas: pointer drags pan instead of editing elements. */
  spacePanning: boolean;
}

/** True for events on the stage itself – the empty background, not an element. */
const onBackground = (event: KonvaEvent<unknown>) => event.target === event.currentTarget;

/**
 * Zoom and pan of the editor stage: wheel/trackpad zoom around the pointer, pinch on touch
 * screens, dragging the background once zoomed (or with Space held), double-click to fit.
 */
export function useStageNavigation(stage: Konva.Stage | null, controller: ViewController): StageNavigation {
  const { store } = controller;
  const canPan = useStore(store, (state) => !state.fitted);
  const spacePanning = useSpacePan(stage?.container() ?? null);
  const [panning, setPanning] = useState(false);

  useStageFollowsView(stage, store);
  usePinchZoom(stage, controller);

  // A hover cursor set by an element must not outlive the switch to panning.
  useEffect(() => {
    if (spacePanning && stage) stage.content.style.cursor = '';
  }, [spacePanning, stage]);

  const stageProps = useMemo<StageNavigation['stageProps']>(
    () => ({
      draggable: canPan || spacePanning,
      dragBoundFunc(position) {
        const { view, viewport, panel } = store.getState();
        const { x, y } = clampPan({ ...view, x: position.x, y: position.y }, viewport, panel);
        return { x, y };
      },
      onWheel(event) {
        event.evt.preventDefault();
        const pointer = event.target.getStage()?.getPointerPosition();
        if (pointer) controller.zoomAt(wheelZoomFactor(event.evt), [pointer.x, pointer.y]);
      },
      onDragStart(event) {
        if (onBackground(event)) setPanning(true);
      },
      onDragMove(event) {
        if (onBackground(event)) controller.panTo(event.target.x(), event.target.y());
      },
      onDragEnd(event) {
        if (onBackground(event)) setPanning(false);
      },
      onDblClick(event) {
        if (onBackground(event)) controller.fit();
      },
      onDblTap(event) {
        if (onBackground(event)) controller.fit();
      },
    }),
    [controller, store, canPan, spacePanning],
  );

  return {
    stageProps,
    spacePanning,
    style: {
      cursor: panning ? 'grabbing' : canPan || spacePanning ? 'grab' : 'default',
      // Zoomed in, one finger pans the panel; fitted, it scrolls the page as usual.
      touchAction: canPan ? 'none' : 'pan-y',
    },
  };
}

/** The stage follows the view imperatively: zooming and panning never re-render React. */
function useStageFollowsView(stage: Konva.Stage | null, store: ViewStore): void {
  useLayoutEffect(() => {
    if (!stage) return;
    const apply = ({ view }: ViewState) => {
      stage.setAttrs({ x: view.x, y: view.y, scaleX: view.scale, scaleY: view.scale });
      stage.batchDraw();
    };
    apply(store.getState());
    return store.subscribe(apply);
  }, [stage, store]);
}
