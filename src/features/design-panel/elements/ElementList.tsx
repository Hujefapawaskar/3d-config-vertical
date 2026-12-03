import { Layers } from 'lucide-react';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Layer } from '@/core/model/configuration';
import { useConfigurator, useProduct, useUi } from '@/core/store/hooks';
import { ElementRow } from '@/features/design-panel/elements/ElementRow';
import { revealInScrollContainers } from '@/features/design-panel/revealInScrollContainers';
import { ToolSection } from '@/features/design-panel/ToolSection';
import { cn } from '@/ui/cn';

const NO_LAYERS: Layer[] = [];
const ROW_SELECTOR = '[data-element-row]';

/**
 * The edited panel's elements, top-most first as in design tools. It mirrors the selection
 * (made here, on the canvas or on the 3D model) and is the keyboard-accessible alternative
 * to the canvas: select, reorder, duplicate, lock and delete.
 */
export function ElementList() {
  const product = useProduct();
  const sectionId = useUi((ui) => ui.activeSectionId);
  const selectedLayerId = useUi((ui) => ui.selectedLayerId);
  const unit = useUi((ui) => ui.unit);
  const layers = useConfigurator((state) => state.configuration.sections[sectionId]?.layers ?? NO_LAYERS);
  const background = useConfigurator(
    (state) => state.configuration.sections[sectionId]?.background ?? '#ffffff',
  );
  const assets = useConfigurator((state) => state.configuration.assets);
  const listRef = useRef<HTMLUListElement>(null);
  const emptyRef = useRef<HTMLParagraphElement>(null);

  const rows = useMemo(() => [...layers].reverse(), [layers]);
  const max = product.design.maxLayersPerSection;

  useRevealSelectedRow(listRef, selectedLayerId);
  useRefocusAfterRemoval({ listRef, emptyRef, sectionId, rows });

  return (
    <ToolSection
      title="Elements"
      description="Top-most first"
      actions={
        <span
          className={cn('text-xs tabular-nums', layers.length >= max ? 'text-warning' : 'text-ink-subtle')}
        >
          {layers.length} of {max}
        </span>
      }
    >
      {rows.length === 0 ? (
        <p
          ref={emptyRef}
          tabIndex={-1}
          className={cn(
            'border-line flex items-center gap-3 rounded-xl border border-dashed px-3.5 py-3',
            'text-ink-muted text-xs',
          )}
        >
          <Layers aria-hidden className="text-ink-subtle size-5 shrink-0" />
          No elements on this panel yet. Add text or upload a logo above.
        </p>
      ) : (
        <ul ref={listRef} className="-mx-1 flex max-h-[19rem] flex-col gap-1 overflow-y-auto px-1">
          {rows.map((layer, index) => (
            <ElementRow
              key={layer.id}
              sectionId={sectionId}
              layer={layer}
              asset={layer.type === 'image' ? assets[layer.assetId] : undefined}
              background={background}
              unit={unit}
              selected={layer.id === selectedLayerId}
              canBringForward={index > 0}
              canSendBackward={index < rows.length - 1}
            />
          ))}
        </ul>
      )}
    </ToolSection>
  );
}

/** A selection made on the canvas or the 3D model scrolls its row into view. */
function useRevealSelectedRow(
  listRef: RefObject<HTMLUListElement | null>,
  selectedLayerId: string | null,
): void {
  useEffect(() => {
    if (!selectedLayerId) return;
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-element-row="${CSS.escape(selectedLayerId)}"]`,
    );
    if (row) revealInScrollContainers(row);
  }, [listRef, selectedLayerId]);
}

interface RefocusOptions {
  listRef: RefObject<HTMLUListElement | null>;
  emptyRef: RefObject<HTMLElement | null>;
  sectionId: string;
  rows: readonly Layer[];
}

/**
 * Deleting an element from its row or its properties removes the focused button, which
 * would drop keyboard focus to the page. Focus moves to the row that took its place.
 */
function useRefocusAfterRemoval({ listRef, emptyRef, sectionId, rows }: RefocusOptions): void {
  const lastFocused = useRef<Element | null>(null);
  const previous = useRef({ sectionId, ids: [] as string[] });
  const idsKey = rows.map((layer) => layer.id).join(' ');

  useEffect(() => {
    const track = (event: FocusEvent) => {
      lastFocused.current = event.target instanceof Element ? event.target : null;
    };
    document.addEventListener('focusin', track);
    return () => document.removeEventListener('focusin', track);
  }, []);

  useEffect(() => {
    const ids = idsKey ? idsKey.split(' ') : [];
    const before = previous.current;
    previous.current = { sectionId, ids };
    if (before.sectionId !== sectionId) return;
    const removedIndex = before.ids.findIndex((id) => !ids.includes(id));
    const focusWasRemoved =
      document.activeElement === document.body && lastFocused.current?.isConnected === false;
    if (removedIndex < 0 || !focusWasRemoved) return;
    const rowButtons = listRef.current?.querySelectorAll<HTMLElement>(ROW_SELECTOR);
    const next = rowButtons?.[Math.min(removedIndex, rowButtons.length - 1)] ?? emptyRef.current;
    next?.focus();
  }, [listRef, emptyRef, sectionId, idsKey]);
}
