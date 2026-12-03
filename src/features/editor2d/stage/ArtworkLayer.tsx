import type Konva from 'konva';
import { useCallback, useEffect, useState } from 'react';
import { Layer, Shape } from 'react-konva';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { imageLookupFor, paintOutsideGhost, paintPrintedArtwork, type PanelShape } from './artwork';

/**
 * The panel's artwork: a faded "outside" ghost under the printed (clipped) elements.
 *
 * The design is read from the store at draw time and the layer is redrawn imperatively when
 * it changes, so a drag repaints this canvas every frame without re-rendering React.
 */
export function ArtworkLayer({ sectionId, panel }: { sectionId: string; panel: PanelShape }) {
  const store = useConfiguratorStoreApi();
  const [layer, setLayer] = useState<Konva.Layer | null>(null);

  useEffect(() => {
    if (!layer) return;
    layer.batchDraw();
    return store.subscribe((state, previous) => {
      const { sections, assets } = state.configuration;
      const changed =
        sections[sectionId] !== previous.configuration.sections[sectionId] ||
        assets !== previous.configuration.assets;
      if (changed) layer.batchDraw();
    });
  }, [store, layer, sectionId]);

  const paint = useCallback(
    (context: Konva.Context) => {
      const { configuration } = store.getState();
      const design = configuration.sections[sectionId];
      if (!design?.layers.length) return;
      const ctx = context._context;
      const images = imageLookupFor(configuration.assets);
      ctx.imageSmoothingQuality = 'high';
      paintOutsideGhost(ctx, design, panel, images);
      paintPrintedArtwork(ctx, design, panel, images);
    },
    [store, sectionId, panel],
  );

  return (
    <Layer ref={setLayer} listening={false}>
      <Shape sceneFunc={paint} perfectDrawEnabled={false} />
    </Layer>
  );
}
