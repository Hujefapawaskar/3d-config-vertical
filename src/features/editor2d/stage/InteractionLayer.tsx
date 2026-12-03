import { useMemo, useState } from 'react';
import { Layer } from 'react-konva';
import { insetPolygon } from '@/core/geometry/polygon';
import { useProduct, useUi } from '@/core/store/hooks';
import type { SnapGuide } from '@/features/editor2d/interaction/snapping';
import type { ViewStore } from '@/features/editor2d/view/viewController';
import type { PanelShape } from './artwork';
import { ElementProxies } from './ElementProxies';
import { LockedSelectionOutline } from './LockedSelectionOutline';
import { PanelGuides } from './PanelGuides';
import { SelectionTransformer } from './SelectionTransformer';
import { SnapGuides } from './SnapGuides';

interface InteractionLayerProps {
  sectionId: string;
  panel: PanelShape;
  view: ViewStore;
  /** False while space-panning: pointer drags then move the view, never an element. */
  listening: boolean;
}

const NO_GUIDES: SnapGuide[] = [];

/** Everything above the artwork: guides, element proxies, snap lines and the transformer. */
export function InteractionLayer({ sectionId, panel, view, listening }: InteractionLayerProps) {
  const safeAreaMm = useProduct().design.safeAreaMm;
  const unit = useUi((ui) => ui.unit);
  const showGuides = useUi((ui) => ui.showGuides);
  // Clean captures (production proof) hide editor-only chrome.
  const captureMode = useUi((ui) => ui.captureMode);
  const [snapGuides, setSnapGuides] = useState(NO_GUIDES);

  const safeArea = useMemo(() => insetPolygon(panel.outline, safeAreaMm), [panel.outline, safeAreaMm]);

  return (
    <Layer listening={listening}>
      <PanelGuides panel={panel} safeArea={safeArea} unit={unit} showGuides={showGuides && !captureMode} />
      <LockedSelectionOutline hidden={captureMode} />
      <ElementProxies sectionId={sectionId} panel={panel} view={view} onSnapGuidesChange={setSnapGuides} />
      <SnapGuides guides={snapGuides} panel={panel} />
      <SelectionTransformer sectionId={sectionId} hidden={captureMode} />
    </Layer>
  );
}
