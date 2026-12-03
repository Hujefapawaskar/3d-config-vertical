import { useId, useMemo, useState } from 'react';
import { useSectionContext, useUi } from '@/core/store/hooks';
import { EditorHeader } from '@/features/editor2d/overlay/EditorHeader';
import { EditorToolbar } from '@/features/editor2d/overlay/EditorToolbar';
import { EmptyPanelHint } from '@/features/editor2d/overlay/EmptyPanelHint';
import { InteractionReadout } from '@/features/editor2d/overlay/InteractionReadout';
import type { PanelShape } from '@/features/editor2d/stage/artwork';
import { EditorStage } from '@/features/editor2d/stage/EditorStage';
import { useElementSize } from '@/features/editor2d/useElementSize';
import { useViewController } from '@/features/editor2d/view/useViewController';
import type { ViewInsets } from '@/features/editor2d/view/viewTransform';
import { cn } from '@/ui/cn';

const KEYBOARD_HELP =
  'Click an element to select it, drag to move it and use the corner handles to resize or rotate it. ' +
  'Arrow keys nudge the selected element (hold Shift for bigger steps), Delete removes it, ' +
  'Ctrl+D duplicates it, Escape deselects, Ctrl+Z undoes and Ctrl+Shift+Z redoes. ' +
  'Scroll or pinch to zoom, drag the background or hold Space to pan, double-click the background to fit.';

interface SectionEditorProps {
  className?: string;
  /**
   * CSS pixels along each edge covered by overlays the parent draws over the editor (a
   * picture-in-picture preview, a floating switch…): the fitted panel and its labels stay clear.
   */
  overlayInsets?: Partial<ViewInsets>;
}

/**
 * The 2D editor of the active panel. It renders the configuration through the shared
 * renderer (pixel parity with the 3D texture and the PDF) and writes every change through
 * store actions, so it stays in sync with the 3D view, the properties panel and undo/redo.
 * Fills its parent and follows its size.
 */
export function SectionEditor({ className, overlayInsets }: SectionEditorProps) {
  const sectionId = useUi((ui) => ui.activeSectionId);
  const context = useSectionContext(sectionId);
  const panel = useMemo<PanelShape>(() => ({ size: context.size, outline: context.outline }), [context]);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const viewport = useElementSize(container);
  const controller = useViewController(viewport, panel.size, sectionId, overlayInsets);
  // Clean captures (PDF) hide every editing aid, the HTML ones included.
  const captureMode = useUi((ui) => ui.captureMode);
  const descriptionId = useId();

  return (
    <section
      ref={setContainer}
      tabIndex={0}
      aria-label={`${context.section.label} design editor`}
      aria-describedby={descriptionId}
      className={cn(
        'bg-stage @container relative isolate h-full w-full overflow-hidden select-none',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:-outline-offset-2',
        className,
      )}
    >
      <p id={descriptionId} className="sr-only">
        {KEYBOARD_HELP}
      </p>
      {viewport && (
        <EditorStage sectionId={sectionId} panel={panel} viewport={viewport} controller={controller} />
      )}
      {!captureMode && (
        <>
          <EmptyPanelHint sectionId={sectionId} />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 @md:p-3">
            <EditorHeader label={context.section.label} size={context.size} />
            <EditorToolbar controller={controller} />
          </div>
          <InteractionReadout view={controller.store} />
        </>
      )}
    </section>
  );
}
