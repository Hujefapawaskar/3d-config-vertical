import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import { Raycaster, Vector2, type Mesh, type Object3D } from 'three';
import { findZoneAtUv, uvToDesignPoint } from '@/core/geometry/sectionSpace';
import type { Layer } from '@/core/model/configuration';
import type { ModelDefinition, Point2 } from '@/core/model/product';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { designStepId, isDesignStep } from '@/features/viewer3d/designStep';
import { startDragSession } from '@/features/viewer3d/interaction/dragSession';
import { pickSurface, type SurfacePick } from '@/features/viewer3d/interaction/surfacePick';

/** A press that moved further than this (px) was an orbit, not a click. */
const CLICK_TOLERANCE_PX = 4;

export interface SurfaceHandlers {
  onPointerMove(event: ThreeEvent<PointerEvent>): void;
  onPointerOut(): void;
  onPointerDown(event: ThreeEvent<PointerEvent>): void;
  onClick(event: ThreeEvent<MouseEvent>): void;
}

function hasEnabledFlag(value: unknown): value is { enabled: boolean } {
  return typeof value === 'object' && value !== null && 'enabled' in value;
}

/**
 * Pointer handlers for the model – the 3D half of the 2D↔3D sync. Everything goes through
 * store actions, so the 2D editor follows on its own:
 *  - hover highlights the panel under the pointer (the store ignores repeated values);
 *  - click selects that panel and its topmost element without moving the camera, and opens
 *    the design step;
 *  - in the design step, dragging an element moves it across its panel as ONE undo step.
 * No React state is touched per pointer move.
 */
export function useSurfaceInteraction(model: ModelDefinition, printMeshes: readonly Mesh[]): SurfaceHandlers {
  const store = useConfiguratorStoreApi();
  const getThree = useThree((state) => state.get);

  return useMemo(() => {
    const surfaces: Object3D[] = [...printMeshes];
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    let cursor = '';
    let dragging = false;

    const eventElement = (): HTMLElement => {
      const { events, gl } = getThree();
      const connected: unknown = events.connected;
      return connected instanceof HTMLElement ? connected : gl.domElement;
    };

    const setCursor = (value: string) => {
      if (value === cursor) return;
      cursor = value;
      eventElement().style.cursor = value;
    };

    const designing = () => {
      const { product, ui } = store.getState();
      return isDesignStep(product, ui.stepId);
    };

    /**
     * Handlers only look at the nearest hit (callers stop propagation): a farther surface –
     * the fabric's back side, the lining – is hidden behind it.
     */
    const pickAt = ({ object, uv }: ThreeEvent<PointerEvent | MouseEvent>): SurfacePick | null => {
      if (!uv || !surfaces.includes(object)) return null;
      return pickSurface(model, store.getState().configuration.sections, [uv.x, uv.y]);
    };

    /** UV under a client position, raycasting the print fabric directly (used while dragging). */
    const uvAt = (clientX: number, clientY: number): Point2 | null => {
      const { camera, gl } = getThree();
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const uv = raycaster.intersectObjects(surfaces, false)[0]?.uv;
      return uv ? [uv.x, uv.y] : null;
    };

    /** Disables the orbit controls; returns the function that re-enables them. */
    const lockOrbit = (): (() => void) => {
      const { controls } = getThree();
      if (!hasEnabledFlag(controls)) return () => undefined;
      controls.enabled = false;
      return () => {
        controls.enabled = true;
      };
    };

    const dragElement = (
      event: ThreeEvent<PointerEvent>,
      { zone, size, point }: SurfacePick,
      layer: Layer,
    ) => {
      const { actions } = store.getState();
      const grab: Point2 = [layer.x - point[0], layer.y - point[1]];
      const unlockOrbit = lockOrbit();
      dragging = true;
      setCursor('grabbing');
      startDragSession({
        element: eventElement(),
        pointerId: event.pointerId,
        origin: { x: event.clientX, y: event.clientY },
        onBegin: () => actions.beginInteraction('3d'),
        onMove: (move) => {
          const uv = uvAt(move.clientX, move.clientY);
          // Only positions on the element's own panel count; elsewhere it simply waits.
          if (!uv || findZoneAtUv(model.zones.sections, uv)?.id !== zone.id) return;
          const [x, y] = uvToDesignPoint(zone, size, uv);
          actions.updateLayer(zone.id, layer.id, { x: x + grab[0], y: y + grab[1] }, { transient: true });
        },
        onEnd: (began) => {
          if (began) actions.endInteraction();
          unlockOrbit();
          dragging = false;
          setCursor('grab');
        },
      });
    };

    return {
      onPointerMove(event) {
        event.stopPropagation();
        if (dragging) return;
        const pick = pickAt(event);
        store.getState().actions.hoverSection(pick?.zone.id ?? null);
        setCursor(!pick ? '' : pick.layer && designing() ? 'grab' : 'pointer');
      },
      onPointerOut() {
        if (dragging) return;
        store.getState().actions.hoverSection(null);
        setCursor('');
      },
      onPointerDown(event) {
        event.stopPropagation();
        const pick = pickAt(event);
        if (dragging || !pick?.layer || event.button !== 0 || !designing()) return;
        const { actions } = store.getState();
        actions.selectSection(pick.zone.id, { focusCamera: false });
        actions.selectLayer(pick.layer.id, pick.zone.id);
        dragElement(event, pick, pick.layer);
      },
      onClick(event) {
        event.stopPropagation();
        const pick = pickAt(event);
        if (!pick || event.delta > CLICK_TOLERANCE_PX) return;
        const { product, ui, actions } = store.getState();
        actions.selectSection(pick.zone.id, { focusCamera: false });
        actions.selectLayer(pick.layer?.id ?? null, pick.zone.id);
        const designStep = designStepId(product);
        if (designStep && ui.stepId !== designStep) actions.setStep(designStep);
      },
    };
  }, [getThree, model, printMeshes, store]);
}
