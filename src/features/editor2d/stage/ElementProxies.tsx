import type Konva from 'konva';
import { memo, useCallback, useState } from 'react';
import { Rect } from 'react-konva';
import { useShallow } from 'zustand/react/shallow';
import { HIGHLIGHT_COLOR } from '@/core/rendering/printAtlas';
import { useRenderResourcesVersion } from '@/core/rendering/resources';
import { useConfigurator, useUi } from '@/core/store/hooks';
import { proxyAttrs } from '@/features/editor2d/interaction/elementTransform';
import { hitBoxWithSlop, PROXY_NAME } from '@/features/editor2d/interaction/proxy';
import type { SnapGuide } from '@/features/editor2d/interaction/snapping';
import { useMoveGesture, type ProxyHandlers } from '@/features/editor2d/interaction/useMoveGesture';
import { findLayer, selectableLayerIds } from '@/features/editor2d/selectors';
import type { ViewStore } from '@/features/editor2d/view/viewController';
import type { PanelShape } from './artwork';

interface ElementProxiesProps {
  sectionId: string;
  panel: PanelShape;
  view: ViewStore;
  onSnapGuidesChange(guides: SnapGuide[]): void;
}

/**
 * Invisible stand-ins for the panel's unlocked elements (see interaction/proxy.ts). The list
 * only re-renders when elements are added, removed, locked or re-ordered; each proxy
 * subscribes to its own element, so a drag re-renders the dragged proxy alone.
 */
export function ElementProxies({ sectionId, panel, view, onSnapGuidesChange }: ElementProxiesProps) {
  const layerIds = useConfigurator(
    useShallow((state) => selectableLayerIds(state.configuration.sections[sectionId])),
  );
  const selectedId = useUi((ui) => ui.selectedLayerId);
  const handlers = useMoveGesture({ sectionId, panel, view, onSnapGuidesChange });

  return layerIds.map((layerId) => (
    <ElementProxy
      key={layerId}
      sectionId={sectionId}
      layerId={layerId}
      selected={layerId === selectedId}
      handlers={handlers}
    />
  ));
}

interface ElementProxyProps {
  sectionId: string;
  layerId: string;
  selected: boolean;
  handlers: ProxyHandlers;
}

const setStageCursor = (event: Konva.KonvaEventObject<MouseEvent>, cursor: string) => {
  const stage = event.target.getStage();
  if (stage) stage.content.style.cursor = cursor;
};

const ElementProxy = memo(function ElementProxy({
  sectionId,
  layerId,
  selected,
  handlers,
}: ElementProxyProps) {
  const layer = useConfigurator((state) => findLayer(state.configuration, sectionId, layerId));
  // Re-render (and re-measure text boxes) once a web font has loaded.
  useRenderResourcesVersion();
  const [hovered, setHovered] = useState(false);

  const onMouseEnter = useCallback((event: Konva.KonvaEventObject<MouseEvent>) => {
    setHovered(true);
    setStageCursor(event, 'move');
  }, []);
  const onMouseLeave = useCallback((event: Konva.KonvaEventObject<MouseEvent>) => {
    setHovered(false);
    setStageCursor(event, '');
  }, []);

  if (!layer) return null;
  return (
    <Rect
      {...proxyAttrs(layer)}
      id={layer.id}
      name={PROXY_NAME}
      draggable
      hitFunc={hitBoxWithSlop}
      stroke={hovered && !selected ? HIGHLIGHT_COLOR : undefined}
      strokeWidth={1}
      strokeScaleEnabled={false}
      perfectDrawEnabled={false}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      {...handlers}
    />
  );
});
