interface DragSessionOptions {
  /** Element that captures the pointer – the one the canvas events are attached to. */
  element: HTMLElement;
  pointerId: number;
  /** Client position of the pointerdown. */
  origin: { x: number; y: number };
  /** The pointer travelled far enough to be a drag (not a click). */
  onBegin(): void;
  onMove(event: PointerEvent): void;
  /** Release, cancel or lost capture; `began` tells whether it was a drag at all. */
  onEnd(began: boolean): void;
}

/** Below this travel a press is a click: it selects without opening an (empty) undo step. */
const DRAG_THRESHOLD_PX = 3;

/**
 * Follows one pointer from pointerdown to release. Pointer capture keeps the drag alive
 * outside the canvas; plain DOM listeners avoid relying on R3F intersections, which are
 * unreliable while the pointer is captured. Works the same for mouse, pen and touch.
 */
export function startDragSession({
  element,
  pointerId,
  origin,
  onBegin,
  onMove,
  onEnd,
}: DragSessionOptions): void {
  let began = false;

  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (!began) {
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < DRAG_THRESHOLD_PX) return;
      began = true;
      onBegin();
    }
    onMove(event);
  };

  const end = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    element.removeEventListener('pointermove', move);
    element.removeEventListener('pointerup', end);
    element.removeEventListener('pointercancel', end);
    element.removeEventListener('lostpointercapture', end);
    if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
    onEnd(began);
  };

  element.setPointerCapture(pointerId);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', end);
  element.addEventListener('lostpointercapture', end);
}
