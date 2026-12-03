import type Konva from 'konva';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Stage } from 'react-konva';
import type { Size2 } from '@/core/model/product';
import { useRenderResourcesVersion } from '@/core/rendering/resources';
import { useConfiguratorActions } from '@/core/store/hooks';
import { gsap, prefersReducedMotion, useGSAP } from '@/features/editor2d/motion';
import { useStageNavigation } from '@/features/editor2d/view/useStageNavigation';
import type { ViewController } from '@/features/editor2d/view/viewController';
import type { PanelShape } from './artwork';
import { ArtworkLayer } from './ArtworkLayer';
import { InteractionLayer } from './InteractionLayer';
import { PanelBackdrop } from './PanelBackdrop';

interface EditorStageProps {
  sectionId: string;
  panel: PanelShape;
  viewport: Size2;
  controller: ViewController;
}

/** Pointer travel (px) before a press becomes a drag: clicks never nudge an element. */
const DRAG_DISTANCE_PX = 3;

/**
 * The Konva stage: backdrop, artwork and interaction layers under one zoom/pan view.
 * Separate canvases keep the expensive panel shadow out of the per-frame redraws of a drag.
 */
export function EditorStage({ sectionId, panel, viewport, controller }: EditorStageProps) {
  const [stage, setStage] = useState<Konva.Stage | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const navigation = useStageNavigation(stage, controller);
  const { selectLayer } = useConfiguratorActions();
  const resourcesVersion = useRenderResourcesVersion();

  // Uploaded images and web fonts finish loading after the first frame.
  useEffect(() => {
    stage?.batchDraw();
  }, [stage, resourcesVersion]);

  // A short fade marks the switch to another panel.
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.fromTo(wrapperRef.current, { opacity: 0.3 }, { opacity: 1, duration: 0.3, ease: 'power1.out' });
    },
    { dependencies: [sectionId], scope: wrapperRef },
  );

  const deselectOnBackground = useCallback(
    (event: Konva.KonvaEventObject<Event>) => {
      if (event.target === event.currentTarget) selectLayer(null);
    },
    [selectLayer],
  );

  return (
    <div ref={wrapperRef} className="absolute inset-0">
      <Stage
        ref={setStage}
        width={viewport.width}
        height={viewport.height}
        style={navigation.style}
        dragDistance={DRAG_DISTANCE_PX}
        {...navigation.stageProps}
        onClick={deselectOnBackground}
        onTap={deselectOnBackground}
      >
        <PanelBackdrop sectionId={sectionId} panel={panel} />
        <ArtworkLayer sectionId={sectionId} panel={panel} />
        <InteractionLayer
          sectionId={sectionId}
          panel={panel}
          view={controller.store}
          listening={!navigation.spacePanning}
        />
      </Stage>
    </div>
  );
}
