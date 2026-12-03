import type { ProductDefinition, StepDefinition } from '@/core/model/product';

/** Step-flow helpers. The wizard is driven by `product.steps`; no step id is hard-coded. */

export function findStep(product: ProductDefinition, stepId: string): StepDefinition {
  return product.steps.find((step) => step.id === stepId) ?? product.steps[0];
}

export function adjacentSteps(
  steps: readonly StepDefinition[],
  stepId: string,
): { previous?: StepDefinition; next?: StepDefinition } {
  const index = steps.findIndex((step) => step.id === stepId);
  if (index < 0) return {};
  return {
    previous: index > 0 ? steps[index - 1] : undefined,
    next: index < steps.length - 1 ? steps[index + 1] : undefined,
  };
}

/** Quantity is asked once the product is fully specified: on the last options step. */
export function asksForQuantity(product: ProductDefinition, stepId: string): boolean {
  return product.steps.findLast((step) => step.kind === 'options')?.id === stepId;
}
