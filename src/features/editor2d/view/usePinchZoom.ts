import type Konva from 'konva';
import { useEffect } from 'react';
import type { Point2 } from '@/core/model/product';
import type { ViewController } from './viewController';

interface Pinch {
  distance: number;
  /** Midpoint between the fingers, in stage pixels. */
  center: Point2;
}

function readPinch(touches: TouchList, bounds: DOMRect): Pinch {
  const a = touches[0];
  const b = touches[1];
  return {
    distance: Math.max(1, Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)),
    center: [(a.clientX + b.clientX) / 2 - bounds.left, (a.clientY + b.clientY) / 2 - bounds.top],
  };
}

/** A pinch takes over from any element or stage drag the first finger started. */
function stopDragging(stage: Konva.Stage): void {
  if (stage.isDragging()) stage.stopDrag();
  stage.find((node: Konva.Node) => node.isDragging()).forEach((node) => node.stopDrag());
}

/**
 * Two-finger pinch on touch screens: zooms around the fingers and pans with them. Native
 * listeners, because Konva stops reporting pointer moves while one of its nodes is dragged.
 */
export function usePinchZoom(stage: Konva.Stage | null, controller: ViewController): void {
  useEffect(() => {
    if (!stage) return;
    const surface = stage.container();
    let previous: Pinch | null = null;

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        previous = null;
        return;
      }
      event.preventDefault();
      const current = readPinch(event.touches, surface.getBoundingClientRect());
      if (previous) {
        stopDragging(stage);
        controller.zoomAt(current.distance / previous.distance, current.center);
        controller.panBy(current.center[0] - previous.center[0], current.center[1] - previous.center[1]);
      }
      previous = current;
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) previous = null;
    };

    surface.addEventListener('touchmove', onTouchMove, { passive: false });
    surface.addEventListener('touchend', onTouchEnd);
    surface.addEventListener('touchcancel', onTouchEnd);
    return () => {
      surface.removeEventListener('touchmove', onTouchMove);
      surface.removeEventListener('touchend', onTouchEnd);
      surface.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [stage, controller]);
}
