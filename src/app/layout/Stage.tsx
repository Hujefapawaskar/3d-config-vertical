import { Maximize2 } from 'lucide-react';
import { useRef } from 'react';
import { MobileViewSwitch } from '@/app/layout/MobileViewSwitch';
import type { ShellLayout } from '@/app/layout/shellLayout';
import type { ViewMode } from '@/core/store/configuratorStore';
import { useConfiguratorActions, useUi } from '@/core/store/hooks';
import { SectionEditor } from '@/features/editor2d/SectionEditor';
import { StageDropZone } from '@/features/uploads/StageDropZone';
import { ProductViewer } from '@/features/viewer3d/ProductViewer';
import { IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

const PIP_CARD = 'absolute z-10 overflow-hidden rounded-xl bg-stage shadow-panel ring-1 ring-line';

/** Where the 3D viewer sits in each mode; in '2d' it becomes a picture-in-picture card. */
function viewerSlotClass(mode: ViewMode, isDesktop: boolean): string {
  if (mode === 'split') return 'absolute inset-x-0 top-0 h-[58%]';
  if (mode === '3d') return 'absolute inset-0';
  return cn(
    PIP_CARD,
    isDesktop ? 'bottom-4 left-4 h-[180px] w-[240px]' : 'bottom-3 left-3 h-[96px] w-[128px]',
  );
}

const EDITOR_SLOT: Record<Exclude<ViewMode, '3d'>, string> = {
  split: 'absolute inset-x-0 bottom-0 h-[42%] border-t border-line',
  '2d': 'absolute inset-0',
};

interface StageProps {
  layout: ShellLayout;
  className?: string;
}

/**
 * The 3D viewer and the 2D editor, arranged by the view mode. The viewer keeps the same
 * position in the React tree in every mode – only its wrapper's classes change – so the
 * WebGL context and the loaded model survive mode switches. Mobile has no room for
 * 'split' and shows it as 3D.
 */
export function Stage({ layout, className }: StageProps) {
  const viewMode = useUi((ui) => ui.viewMode);
  const mode: ViewMode = !layout.isDesktop && viewMode === 'split' ? '3d' : viewMode;
  const viewerSlotRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(mode);

  useGSAP(
    () => {
      const enteringPip = mode === '2d' && previousMode.current !== '2d';
      previousMode.current = mode;
      if (enteringPip && viewerSlotRef.current && !prefersReducedMotion()) {
        gsap.from(viewerSlotRef.current, {
          autoAlpha: 0,
          scale: 0.9,
          transformOrigin: 'left bottom',
          duration: 0.3,
          ease: 'power2.out',
          clearProps: 'transform,opacity,visibility',
        });
      }
    },
    { dependencies: [mode] },
  );

  return (
    <StageDropZone className={cn('bg-stage relative overflow-hidden', className)}>
      <div ref={viewerSlotRef} className={viewerSlotClass(mode, layout.isDesktop)}>
        <ProductViewer className="size-full" />
        {mode === '2d' && <EnlargeViewerButton />}
      </div>
      {mode !== '3d' && (
        <div className={EDITOR_SLOT[mode]}>
          <SectionEditor className="size-full" />
        </div>
      )}
      {/* Bottom right: the viewer's and the editor's own controls take the top edge. */}
      {!layout.isDesktop && <MobileViewSwitch className="absolute right-3 bottom-3 z-20" />}
    </StageDropZone>
  );
}

function EnlargeViewerButton() {
  const actions = useConfiguratorActions();
  return (
    <IconButton
      label="Enlarge 3D view"
      size="sm"
      onClick={() => actions.setViewMode('split')}
      className="bg-surface/90 absolute top-1.5 right-1.5 shadow-sm backdrop-blur"
    >
      <Maximize2 aria-hidden="true" className="size-3.5" />
    </IconButton>
  );
}
