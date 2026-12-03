import type Konva from 'konva';
import { Shape } from 'react-konva';
import { layerCorners } from '@/core/geometry/layerGeometry';
import { getLayerBox } from '@/core/rendering/drawLayer';
import { HIGHLIGHT_COLOR } from '@/core/rendering/printAtlas';
import { useRenderResourcesVersion } from '@/core/rendering/resources';
import { useConfigurator } from '@/core/store/hooks';
import { selectedLayer } from '@/features/editor2d/selectors';
import { paintInScreenSpace, tracePath } from './paint';

/**
 * A locked element selected from the layer list gets no handles on the canvas; a dashed
 * outline (like the 3D view's) still shows which element is selected.
 */
export function LockedSelectionOutline({ hidden }: { hidden: boolean }) {
  const layer = useConfigurator((state) => {
    const selected = selectedLayer(state);
    return selected?.locked ? selected : null;
  });
  // Re-render (and re-measure text boxes) once a web font has loaded.
  useRenderResourcesVersion();

  if (!layer || hidden) return null;
  const corners = layerCorners(layer, getLayerBox(layer));

  const paint = (context: Konva.Context) => {
    paintInScreenSpace(context, (painter) => {
      const { ctx } = painter;
      ctx.beginPath();
      tracePath(painter, corners);
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = HIGHLIGHT_COLOR;
      ctx.stroke();
    });
  };

  return <Shape sceneFunc={paint} listening={false} perfectDrawEnabled={false} />;
}
