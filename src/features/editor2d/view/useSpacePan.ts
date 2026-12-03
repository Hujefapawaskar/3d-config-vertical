import { useEffect, useState } from 'react';
import { isTextEntryTarget } from '@/features/editor2d/shortcuts';

/**
 * Design-tool convention: holding Space while the pointer is over the canvas turns pointer
 * drags into panning. Returns whether Space is currently held for that purpose.
 */
export function useSpacePan(surface: HTMLElement | null): boolean {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!surface) return;
    let hovered = surface.matches(':hover');
    let active = false;
    const setActive = (value: boolean) => {
      active = value;
      setHeld(value);
    };

    const onPointerEnter = () => {
      hovered = true;
    };
    const onPointerLeave = () => {
      hovered = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      if (!active && (!hovered || isTextEntryTarget(event.target))) return;
      // No page scroll, and no activation of a toolbar button that still has focus.
      event.preventDefault();
      if (!active) setActive(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || !active) return;
      event.preventDefault();
      setActive(false);
    };
    const onBlur = () => setActive(false);

    surface.addEventListener('pointerenter', onPointerEnter);
    surface.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      surface.removeEventListener('pointerenter', onPointerEnter);
      surface.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [surface]);

  return held;
}
