import type Konva from 'konva';
import { useCallback } from 'react';
import { Layer, Shape } from 'react-konva';
import { useConfigurator } from '@/core/store/hooks';
import type { PanelShape } from './artwork';
import { CHROME, paintInScreenSpace, tracePath } from './paint';

/**
 * The fabric panel itself: its printable shape filled with the background colour and lifted
 * off the stage by a soft shadow. A layer of its own, because blurred shadows are costly and
 * this one only changes with the colour or the view – never while elements are dragged.
 */
export function PanelBackdrop({ sectionId, panel }: { sectionId: string; panel: PanelShape }) {
  const background = useConfigurator((state) => state.configuration.sections[sectionId]?.background);

  const paint = useCallback(
    (context: Konva.Context) => {
      if (!background) return;
      paintInScreenSpace(context, (painter) => {
        const { ctx, pixelRatio } = painter;
        ctx.beginPath();
        tracePath(painter, panel.outline);
        ctx.fillStyle = background;
        ctx.shadowColor = CHROME.shadow;
        ctx.shadowBlur = 22 * pixelRatio;
        ctx.shadowOffsetY = 8 * pixelRatio;
        ctx.fill();
        ctx.shadowColor = CHROME.shadowNear;
        ctx.shadowBlur = 2 * pixelRatio;
        ctx.shadowOffsetY = 1 * pixelRatio;
        ctx.fill();
      });
    },
    [background, panel],
  );

  return (
    <Layer listening={false}>
      <Shape sceneFunc={paint} perfectDrawEnabled={false} />
    </Layer>
  );
}
