import { useId, useLayoutEffect, useRef, type RefObject } from 'react';
import type { ShellLayout } from '@/app/layout/shellLayout';
import { StepPanel } from '@/app/layout/StepPanel';
import { findStep } from '@/app/layout/steps';
import { StepTabs } from '@/app/layout/StepTabs';
import { useConfiguratorActions, useProduct, useUi } from '@/core/store/hooks';
import { PriceBar } from '@/features/pricing/components';
import { cn } from '@/ui/cn';

interface SidebarProps {
  layout: ShellLayout;
  /** Target of the shell's "skip to configuration" link. */
  id?: string;
}

/**
 * The configuration column: step tabs, the active step and – on desktop – the price bar
 * pinned underneath. On desktop it scrolls on its own; on mobile it flows with the page
 * and the step tabs stick to the top.
 */
export function Sidebar({ layout, id }: SidebarProps) {
  const product = useProduct();
  const stepId = useUi((ui) => ui.stepId);
  const actions = useConfiguratorActions();
  const step = findStep(product, stepId);
  const baseId = useId();
  const tabId = (candidate: string) => `${baseId}-tab-${candidate}`;
  const panelId = `${baseId}-panel`;
  const asideRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useStepStartInView(step.id, layout.isDesktop ? scrollRef : asideRef, layout.isDesktop);

  return (
    <aside
      ref={asideRef}
      id={id}
      tabIndex={-1}
      aria-label="Configuration"
      className={cn(
        'bg-surface flex flex-col outline-none',
        layout.isDesktop ? 'border-line min-h-0 border-l' : 'flex-1',
      )}
    >
      <StepTabs
        steps={product.steps}
        activeStepId={step.id}
        onSelect={actions.setStep}
        panelId={panelId}
        tabId={tabId}
        className={layout.isDesktop ? undefined : 'sticky top-0 z-20'}
      />
      <div
        ref={scrollRef}
        className={cn(
          layout.isDesktop && 'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain',
        )}
      >
        <StepPanel key={step.id} step={step} id={panelId} labelledBy={tabId(step.id)} />
      </div>
      {layout.isDesktop && (
        // The review step ends with its own Add to cart, so the pinned bar shows just the total there.
        <PriceBar className="border-line bg-surface border-t" showCheckout={step.kind !== 'review'} />
      )}
    </aside>
  );
}

/**
 * Brings the start of a newly opened step into view: the desktop sidebar scrolls back to
 * its top; on mobile the page scrolls back up to the step tabs if they were scrolled past.
 */
function useStepStartInView(
  stepId: string,
  target: RefObject<HTMLElement | null>,
  scrollsInside: boolean,
): void {
  const shownStepId = useRef(stepId);
  useLayoutEffect(() => {
    if (shownStepId.current === stepId) return;
    shownStepId.current = stepId;
    const element = target.current;
    if (!element) return;
    if (scrollsInside) element.scrollTo({ top: 0 });
    else if (element.getBoundingClientRect().top < 0) element.scrollIntoView({ block: 'start' });
  }, [stepId, target, scrollsInside]);
}
