import { useLayoutEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { layerCorners } from '@/core/geometry/layerGeometry';
import { getLayerBox } from '@/core/rendering/drawLayer';
import { useSelectedLayer, useUi } from '@/core/store/hooks';
import { gsap, prefersReducedMotion, useGSAP } from '@/features/editor2d/motion';
import type { ViewStore } from '@/features/editor2d/view/viewController';
import { formatSize } from '@/lib/units';

/** Distance from the element's screen bounds; above the element it also clears the rotate handle. */
const GAP_BELOW_PX = 14;
const GAP_ABOVE_PX = 44;
const EDGE_PX = 8;

/**
 * Live size and rotation of the element while it is dragged, transformed or nudged, shown just
 * under the element, where the eye already is.
 */
export function InteractionReadout({ view }: { view: ViewStore }) {
  const active = useUi((ui) => ui.interaction !== null);
  // Only subscribed to the element while an interaction runs.
  return active ? <ReadoutChip view={view} /> : null;
}

function ReadoutChip({ view }: { view: ViewStore }) {
  const layer = useSelectedLayer();
  const unit = useUi((ui) => ui.unit);
  const transform = useStore(view, (state) => state.view);
  const viewport = useStore(view, (state) => state.viewport);
  const anchorRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from(chipRef.current, { autoAlpha: 0, y: 4, duration: 0.15, ease: 'power1.out' });
    },
    { scope: chipRef },
  );

  // Positioned once the chip is measured (its width follows the text), before paint. It goes
  // above the element, or against the bottom edge, when there is no room below.
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor || !layer) return;
    const corners = layerCorners(layer, getLayerBox(layer));
    const xs = corners.map(([x]) => transform.x + x * transform.scale);
    const ys = corners.map(([, y]) => transform.y + y * transform.scale);
    const { offsetWidth: width, offsetHeight: height } = anchor;
    const centreX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const left = Math.max(EDGE_PX, Math.min(centreX - width / 2, viewport.width - width - EDGE_PX));
    const below = Math.max(...ys) + GAP_BELOW_PX;
    const above = Math.min(...ys) - GAP_ABOVE_PX - height;
    const bottomEdge = viewport.height - height - EDGE_PX;
    const top = below <= bottomEdge ? below : above >= EDGE_PX ? above : bottomEdge;
    anchor.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  });

  if (!layer) return null;
  return (
    <div ref={anchorRef} className="pointer-events-none absolute top-0 left-0" aria-hidden>
      <p
        ref={chipRef}
        className="bg-ink/90 shadow-panel rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap text-white tabular-nums"
      >
        {formatSize(getLayerBox(layer), unit)}
        <span className="mx-1.5 text-white/50">·</span>
        {Math.round(layer.rotation)}°
      </p>
    </div>
  );
}
