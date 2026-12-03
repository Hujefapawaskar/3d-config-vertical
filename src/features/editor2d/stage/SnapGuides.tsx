import type Konva from 'konva';
import { useCallback } from 'react';
import { Shape } from 'react-konva';
import type { SnapGuide } from '@/features/editor2d/interaction/snapping';
import type { PanelShape } from './artwork';
import { CHROME, crisp, paintInScreenSpace } from './paint';

/** How far snap lines reach beyond the panel's bounding box. */
const OVERSHOOT_PX = 12;

/** Magenta lines showing what the dragged element's centre is snapped to. */
export function SnapGuides({ guides, panel }: { guides: readonly SnapGuide[]; panel: PanelShape }) {
  const paint = useCallback(
    (context: Konva.Context) => {
      if (!guides.length) return;
      const { width, height } = panel.size;
      paintInScreenSpace(context, ({ ctx, toScreen }) => {
        ctx.beginPath();
        for (const { axis, value } of guides) {
          if (axis === 'x') {
            const [x, top] = toScreen([value, 0]);
            const [, bottom] = toScreen([value, height]);
            ctx.moveTo(crisp(x), top - OVERSHOOT_PX);
            ctx.lineTo(crisp(x), bottom + OVERSHOOT_PX);
          } else {
            const [left, y] = toScreen([0, value]);
            const [right] = toScreen([width, value]);
            ctx.moveTo(left - OVERSHOOT_PX, crisp(y));
            ctx.lineTo(right + OVERSHOOT_PX, crisp(y));
          }
        }
        ctx.lineWidth = 1;
        ctx.strokeStyle = CHROME.snap;
        ctx.stroke();
      });
    },
    [guides, panel],
  );

  return <Shape sceneFunc={paint} listening={false} perfectDrawEnabled={false} />;
}
