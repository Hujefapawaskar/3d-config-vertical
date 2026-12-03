import { useRef } from 'react';
import { StepNavButtons } from '@/app/layout/StepNavButtons';
import { asksForQuantity } from '@/app/layout/steps';
import type { StepDefinition } from '@/core/model/product';
import { useProduct } from '@/core/store/hooks';
import { DesignStepPanel } from '@/features/design-panel/DesignStepPanel';
import { OptionsStep, QuantityField } from '@/features/options';
import { ReviewStep } from '@/features/review';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

interface StepPanelProps {
  step: StepDefinition;
  id: string;
  /** id of the tab that labels this panel. */
  labelledBy: string;
}

/**
 * The active step's tab panel: heading, the body for the step's kind, Back / Next. Render
 * it with `key={step.id}` – each step mounts fresh and enters with a short staggered fade.
 */
export function StepPanel({ step, id, labelledBy }: StepPanelProps) {
  const product = useProduct();
  const ref = useRef<HTMLDivElement>(null);
  const position = product.steps.findIndex((candidate) => candidate.id === step.id) + 1;

  useGSAP(
    () => {
      const panel = ref.current;
      if (!panel || prefersReducedMotion()) return;
      gsap.from(panel.children, {
        autoAlpha: 0,
        y: 10,
        duration: 0.32,
        stagger: 0.05,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} id={id} role="tabpanel" aria-labelledby={labelledBy} className="px-5 pt-6 pb-8 lg:px-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-wide uppercase">
          Step {position} of {product.steps.length}
        </p>
        <h2 className="font-display text-ink mt-1 text-xl font-bold">{step.label}</h2>
        <p className="text-ink-muted mt-1 text-sm">{step.description}</p>
      </div>
      <StepBody step={step} />
      <StepNavButtons step={step} />
    </div>
  );
}

function StepBody({ step }: { step: StepDefinition }) {
  const product = useProduct();
  switch (step.kind) {
    case 'options':
      return (
        <div className="mt-1">
          <OptionsStep stepId={step.id} />
          {asksForQuantity(product, step.id) && <QuantityField className="border-line border-t pt-5" />}
        </div>
      );
    case 'design':
      return (
        <div className="mt-5">
          <DesignStepPanel />
        </div>
      );
    case 'review':
      return (
        <div className="mt-6">
          <ReviewStep />
        </div>
      );
  }
}
