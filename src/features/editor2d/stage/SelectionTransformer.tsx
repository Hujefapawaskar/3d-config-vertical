import type Konva from 'konva';
import { useEffect, useRef } from 'react';
import { Transformer } from 'react-konva';
import { HIGHLIGHT_COLOR } from '@/core/rendering/printAtlas';
import { useConfigurator } from '@/core/store/hooks';
import { findProxy } from '@/features/editor2d/interaction/proxy';
import { useTransformGesture } from '@/features/editor2d/interaction/useTransformGesture';
import { selectedLayer } from '@/features/editor2d/selectors';

/** Corner anchors only: every resize is uniform, so artwork is never distorted. */
const CORNER_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const ROTATION_SNAPS = [0, 45, 90, 135, 180, 225, 270, 315];
const ROTATION_SNAP_TOLERANCE = 4;
const ANCHOR_SIZE = 10;

/** The rotate handle is round, so it reads differently from the square resize corners. */
function styleAnchor(anchor: Konva.Rect): void {
  if (anchor.hasName('rotater')) anchor.cornerRadius(ANCHOR_SIZE / 2);
}

/** Resize/rotate handles on the selected element (unlocked elements only). */
export function SelectionTransformer({ sectionId, hidden }: { sectionId: string; hidden: boolean }) {
  const transformerRef = useRef<Konva.Transformer>(null);
  const editableId = useConfigurator((state) => {
    const layer = selectedLayer(state);
    return layer && !layer.locked ? layer.id : null;
  });
  const gesture = useTransformGesture(sectionId);

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = transformer?.getStage();
    if (!transformer || !stage) return;
    const proxy = editableId ? findProxy(stage, editableId) : undefined;
    transformer.nodes(proxy ? [proxy] : []);
  }, [editableId]);

  return (
    <Transformer
      ref={transformerRef}
      visible={!hidden}
      enabledAnchors={CORNER_ANCHORS}
      keepRatio
      flipEnabled={false}
      rotationSnaps={ROTATION_SNAPS}
      rotationSnapTolerance={ROTATION_SNAP_TOLERANCE}
      rotateAnchorOffset={26}
      rotateAnchorCursor="grab"
      anchorSize={ANCHOR_SIZE}
      anchorCornerRadius={3}
      anchorFill="#ffffff"
      anchorStroke={HIGHLIGHT_COLOR}
      anchorStrokeWidth={1.5}
      anchorStyleFunc={styleAnchor}
      borderStroke={HIGHLIGHT_COLOR}
      borderStrokeWidth={1.5}
      ignoreStroke
      boundBoxFunc={gesture.boundBoxFunc}
      onTransformStart={gesture.onTransformStart}
      onTransform={gesture.onTransform}
      onTransformEnd={gesture.onTransformEnd}
    />
  );
}
