import { ChevronDown, ChevronUp, Copy, Lock, LockOpen, Trash2 } from 'lucide-react';
import { memo, type ComponentProps } from 'react';
import type { ImageAsset, Layer } from '@/core/model/configuration';
import { useConfiguratorActions, useConfiguratorStoreApi } from '@/core/store/hooks';
import { describeElement } from '@/features/design-panel/elements/describeElement';
import { ElementGlyph } from '@/features/design-panel/elements/ElementGlyph';
import { freeSlots, notifyPanelFull } from '@/features/uploads/uploadImages';
import type { LengthUnit } from '@/lib/units';
import { cn } from '@/ui/cn';

interface ElementRowProps {
  sectionId: string;
  layer: Layer;
  asset: ImageAsset | undefined;
  background: string;
  unit: LengthUnit;
  selected: boolean;
  /** False for the top-most element. */
  canBringForward: boolean;
  /** False for the bottom-most element. */
  canSendBackward: boolean;
}

/**
 * One element of the list: selecting it, and its quick actions. The actions show on the
 * selected row, on hover and while the row has keyboard focus, so the list stays calm and
 * the other rows keep their full width for the element names.
 */
export const ElementRow = memo(function ElementRow({
  sectionId,
  layer,
  asset,
  background,
  unit,
  selected,
  canBringForward,
  canSendBackward,
}: ElementRowProps) {
  const store = useConfiguratorStoreApi();
  const actions = useConfiguratorActions();

  const duplicate = () => {
    if (freeSlots(store, sectionId) > 0) actions.duplicateLayer(sectionId, layer.id);
    else notifyPanelFull(store.getState().product.design.maxLayersPerSection);
  };

  return (
    <li
      className={cn(
        'group flex items-center gap-1 rounded-lg border p-1 transition-colors',
        selected ? 'border-accent/40 bg-accent-soft' : 'hover:bg-canvas border-transparent',
      )}
    >
      <button
        type="button"
        data-element-row={layer.id}
        aria-pressed={selected}
        onClick={() => actions.selectLayer(layer.id)}
        className="focus-visible:outline-accent flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-0.5 text-left focus-visible:outline-2"
      >
        <ElementGlyph layer={layer} asset={asset} background={background} />
        <span className="min-w-0 flex-1">
          <span className="text-ink block truncate text-sm font-medium">{layer.name}</span>
          <span className="text-ink-muted block truncate text-xs">{describeElement(layer, unit)}</span>
        </span>
      </button>
      <div
        className={cn('items-center', selected ? 'flex' : 'hidden group-focus-within:flex group-hover:flex')}
      >
        <RowAction
          label="Bring forward"
          elementName={layer.name}
          disabled={!canBringForward}
          onClick={() => actions.moveLayer(sectionId, layer.id, 'up')}
        >
          <ChevronUp className="size-4" />
        </RowAction>
        <RowAction
          label="Send backward"
          elementName={layer.name}
          disabled={!canSendBackward}
          onClick={() => actions.moveLayer(sectionId, layer.id, 'down')}
        >
          <ChevronDown className="size-4" />
        </RowAction>
        <RowAction label="Duplicate" elementName={layer.name} onClick={duplicate}>
          <Copy className="size-3.5" />
        </RowAction>
        <RowAction
          label="Delete"
          tone="danger"
          elementName={layer.name}
          disabled={layer.locked}
          onClick={() => actions.removeLayer(sectionId, layer.id)}
        >
          <Trash2 className="size-3.5" />
        </RowAction>
      </div>
      {/* A toggle keeps its name; the pressed state says whether the element is locked. */}
      <RowAction
        label="Lock"
        tooltip={layer.locked ? 'Unlock' : 'Lock'}
        tone={layer.locked ? 'active' : 'default'}
        elementName={layer.name}
        aria-pressed={layer.locked}
        onClick={() => actions.updateLayer(sectionId, layer.id, { locked: !layer.locked })}
      >
        {layer.locked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
      </RowAction>
    </li>
  );
});

const TONES = {
  default: 'text-ink-subtle hover:bg-ink/5 hover:text-ink',
  active: 'text-ink hover:bg-ink/5',
  danger: 'text-ink-subtle hover:bg-danger/10 hover:text-danger',
} as const;

interface RowActionProps extends ComponentProps<'button'> {
  /** Action name; with `elementName` it forms the accessible name. */
  label: string;
  /** Element the action applies to – every row repeats the same actions. */
  elementName: string;
  /** Hover text; defaults to `label`. */
  tooltip?: string;
  tone?: keyof typeof TONES;
}

function RowAction({
  label,
  elementName,
  tooltip = label,
  tone = 'default',
  className,
  ...rest
}: RowActionProps) {
  return (
    <button
      type="button"
      title={tooltip}
      aria-label={`${label}: ${elementName}`}
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-md transition-colors',
        'focus-visible:outline-accent focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-35',
        TONES[tone],
        className,
      )}
      {...rest}
    />
  );
}
