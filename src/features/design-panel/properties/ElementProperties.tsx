import { Copy, Lock, LockOpen, Trash2 } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { polygonCentroid } from '@/core/geometry/polygon';
import type { Layer } from '@/core/model/configuration';
import {
  useConfigurator,
  useConfiguratorActions,
  useConfiguratorStoreApi,
  useProduct,
  useSectionContext,
  useSelectedLayer,
  useUi,
} from '@/core/store/hooks';
import { ImageProperties } from '@/features/design-panel/properties/ImageProperties';
import { PlacementProperties } from '@/features/design-panel/properties/PlacementProperties';
import { TextProperties } from '@/features/design-panel/properties/TextProperties';
import { useTextEditRequest, type TextEditRequest } from '@/features/design-panel/properties/textEditRequest';
import { useLayerEditor } from '@/features/design-panel/properties/useLayerEditor';
import { ToolSection } from '@/features/design-panel/ToolSection';
import { useEntranceAnimation } from '@/features/design-panel/useEntranceAnimation';
import { freeSlots, notifyPanelFull } from '@/features/uploads/uploadImages';
import { Button, IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';

/** Properties of the selected element (nothing when no element is selected). */
export function ElementProperties() {
  const layer = useSelectedLayer();
  const sectionId = useUi((ui) => ui.activeSectionId);
  const textEdit = useTextEditRequest();
  if (!layer) return null;
  return (
    // Keyed by element: a new selection gets fresh field state and its entrance animation.
    <SelectedElementProperties
      key={layer.id}
      sectionId={sectionId}
      layer={layer}
      textEditRequest={textEdit.request?.layerId === layer.id ? textEdit.request : null}
      onTextEditHandled={textEdit.clear}
    />
  );
}

interface SelectedElementPropertiesProps {
  sectionId: string;
  layer: Layer;
  textEditRequest: TextEditRequest | null;
  onTextEditHandled: () => void;
}

function SelectedElementProperties({
  sectionId,
  layer,
  textEditRequest,
  onTextEditHandled,
}: SelectedElementPropertiesProps) {
  const product = useProduct();
  const unit = useUi((ui) => ui.unit);
  const asset = useConfigurator((state) =>
    layer.type === 'image' ? state.configuration.assets[layer.assetId] : undefined,
  );
  const { size, outline } = useSectionContext(sectionId);
  const panelCentre = useMemo(() => polygonCentroid(outline), [outline]);
  const editor = useLayerEditor(sectionId, layer.id);
  const contentRef = useRef<HTMLDivElement>(null);
  useEntranceAnimation(contentRef);

  return (
    <ToolSection
      title={layer.type === 'text' ? 'Selected text' : 'Selected image'}
      actions={<ElementActions sectionId={sectionId} layer={layer} />}
    >
      <div ref={contentRef} className="flex flex-col gap-4">
        {layer.locked && <LockedNotice onUnlock={() => editor.commit({ locked: false })} />}
        {/* Disabling the fieldset makes every control of a locked element read-only at once. */}
        <fieldset disabled={layer.locked} className="flex min-w-0 flex-col gap-5">
          <legend className="sr-only">Properties of {layer.name}</legend>
          {layer.type === 'text' ? (
            <TextProperties
              layer={layer}
              editor={editor}
              unit={unit}
              focusRequest={textEditRequest}
              onFocusHandled={onTextEditHandled}
            />
          ) : (
            <ImageProperties
              layer={layer}
              asset={asset}
              editor={editor}
              unit={unit}
              minElementMm={product.design.minElementMm}
            />
          )}
          <PlacementProperties
            layer={layer}
            editor={editor}
            unit={unit}
            panelSize={size}
            panelCentre={panelCentre}
          />
        </fieldset>
      </div>
    </ToolSection>
  );
}

function ElementActions({ sectionId, layer }: { sectionId: string; layer: Layer }) {
  const store = useConfiguratorStoreApi();
  const actions = useConfiguratorActions();

  const duplicate = () => {
    if (freeSlots(store, sectionId) > 0) actions.duplicateLayer(sectionId, layer.id);
    else notifyPanelFull(store.getState().product.design.maxLayersPerSection);
  };

  return (
    <div className="flex items-center gap-0.5">
      {/* A toggle keeps its name; the pressed state tells whether the element is locked. */}
      <IconButton
        label="Lock element"
        size="sm"
        active={layer.locked}
        aria-pressed={layer.locked}
        onClick={() => actions.updateLayer(sectionId, layer.id, { locked: !layer.locked })}
      >
        {layer.locked ? <Lock aria-hidden className="size-4" /> : <LockOpen aria-hidden className="size-4" />}
      </IconButton>
      <IconButton label="Duplicate element" size="sm" onClick={duplicate}>
        <Copy aria-hidden className="size-4" />
      </IconButton>
      <IconButton
        label="Delete element"
        size="sm"
        disabled={layer.locked}
        onClick={() => actions.removeLayer(sectionId, layer.id)}
      >
        <Trash2 aria-hidden className="size-4" />
      </IconButton>
    </div>
  );
}

function LockedNotice({ onUnlock }: { onUnlock: () => void }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2',
        'border-line bg-canvas rounded-lg border px-3 py-2',
      )}
    >
      <p className="text-ink-muted flex items-center gap-2 text-xs">
        <Lock aria-hidden className="size-3.5 shrink-0" />
        Locked – it can't be moved or changed.
      </p>
      <Button size="sm" icon={<LockOpen aria-hidden className="size-3.5" />} onClick={onUnlock}>
        Unlock
      </Button>
    </div>
  );
}
