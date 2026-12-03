import { ArrowLeft, ArrowRight } from 'lucide-react';
import { adjacentSteps } from '@/app/layout/steps';
import type { StepDefinition } from '@/core/model/product';
import { useConfiguratorActions, useProduct } from '@/core/store/hooks';
import { Button } from '@/ui/Button';

/** Back / Next at the end of a step. */
export function StepNavButtons({ step }: { step: StepDefinition }) {
  const product = useProduct();
  const actions = useConfiguratorActions();
  const { previous, next } = adjacentSteps(product.steps, step.id);
  if (!previous && !next) return null;

  return (
    <div className="border-line mt-6 flex items-center justify-between gap-3 border-t pt-5">
      {previous ? (
        <Button
          variant="ghost"
          icon={<ArrowLeft aria-hidden="true" className="size-4" />}
          onClick={() => actions.setStep(previous.id)}
        >
          Back<span className="sr-only"> to {previous.label}</span>
        </Button>
      ) : (
        <span />
      )}
      {next && (
        <Button variant="secondary" className="font-semibold" onClick={() => actions.setStep(next.id)}>
          Next: {next.label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      )}
    </div>
  );
}
