import { ImageUp, TriangleAlert } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import { useConfigurator, useConfiguratorStoreApi } from '@/core/store/hooks';
import { describeUploadLimits } from '@/features/uploads/uploadLimits';
import { useFileDrop, usePreventFileDropNavigation } from '@/features/uploads/useFileDrop';
import { usePendingUploads, useUploadImages } from '@/features/uploads/useImageUploads';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

/**
 * Wraps the 3D/2D stage: image files dragged over it show where they will go, and dropping
 * them uploads each one to the active panel – the same flow as the Upload button.
 */
export function StageDropZone({ children, className }: { children: ReactNode; className?: string }) {
  usePreventFileDropNavigation();
  const store = useConfiguratorStoreApi();
  const upload = useUploadImages();
  const { isOver, dropHandlers } = useFileDrop((files) => {
    // Read at drop time: the target is whatever panel is active when the files land.
    const sectionId = store.getState().ui.activeSectionId;
    showDesignStep(store);
    void upload(files, sectionId);
  });

  return (
    <div className={cn('relative', className)} {...dropHandlers}>
      {children}
      <DropOverlay visible={isOver} />
    </div>
  );
}

/** The new logo is selected after the upload; the design tools let the customer adjust it. */
function showDesignStep(store: ConfiguratorStore): void {
  const { product, ui, actions } = store.getState();
  const designStep = product.steps.find((step) => step.kind === 'design');
  if (designStep && ui.stepId !== designStep.id) actions.setStep(designStep.id);
}

function DropOverlay({ visible }: { visible: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const panelLabel = useConfigurator(
    (state) => state.product.sections.find((section) => section.id === state.ui.activeSectionId)?.label ?? '',
  );
  const usedSlots = useConfigurator(
    (state) => state.configuration.sections[state.ui.activeSectionId]?.layers.length ?? 0,
  );
  const activeSectionId = useConfigurator((state) => state.ui.activeSectionId);
  const reservedSlots = usePendingUploads().filter((upload) => upload.sectionId === activeSectionId).length;
  const design = useConfigurator((state) => state.product.design);
  const full = usedSlots + reservedSlots >= design.maxLayersPerSection;

  useGSAP(
    () => {
      const overlay = ref.current;
      if (!overlay) return;
      const target = { autoAlpha: visible ? 1 : 0 };
      if (prefersReducedMotion()) {
        gsap.set(overlay, target);
        return;
      }
      gsap.to(overlay, { ...target, duration: visible ? 0.18 : 0.12, ease: 'power1.out', overwrite: true });
    },
    { dependencies: [visible] },
  );

  return (
    <div
      ref={ref}
      aria-hidden
      className="bg-accent/10 pointer-events-none invisible absolute inset-0 z-30 grid place-items-center p-6 opacity-0"
    >
      <div className="border-accent absolute inset-3 rounded-2xl border-2 border-dashed" />
      <div className="bg-surface shadow-panel relative flex max-w-xs flex-col items-center gap-2 rounded-2xl px-6 py-5 text-center">
        <span
          className={cn(
            'grid size-11 place-items-center rounded-full',
            full ? 'bg-warning/10 text-warning' : 'bg-accent-soft text-accent',
          )}
        >
          {full ? <TriangleAlert className="size-5" /> : <ImageUp className="size-5" />}
        </span>
        <p className="font-display text-ink text-base font-semibold">
          {full ? `${panelLabel} is full` : `Drop to add to ${panelLabel}`}
        </p>
        <p className="text-ink-muted text-xs">
          {full
            ? `A panel holds up to ${design.maxLayersPerSection} elements. Remove one to add another.`
            : describeUploadLimits(design.upload)}
        </p>
      </div>
    </div>
  );
}
