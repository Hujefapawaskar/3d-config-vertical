import type { ProductDefinition } from '@/core/model/product';

/**
 * The wizard step where panels are designed. Editor feedback on the model (highlights,
 * dragging artwork) only exists there; the step is found by kind, never by a hard-coded id.
 */
export function designStepId(product: ProductDefinition): string | undefined {
  return product.steps.find((step) => step.kind === 'design')?.id;
}

export function isDesignStep(product: ProductDefinition, stepId: string): boolean {
  return product.steps.some((step) => step.id === stepId && step.kind === 'design');
}
