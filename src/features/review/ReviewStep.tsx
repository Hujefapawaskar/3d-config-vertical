import { useConfiguratorActions, useProduct } from '@/core/store/hooks';
import { QuantityField } from '@/features/options';
import { PriceBreakdown } from '@/features/pricing/components';
import { PanelOverview } from '@/features/review/PanelOverview';
import { ReviewActions } from '@/features/review/ReviewActions';
import { SelectionSummary } from '@/features/review/SelectionSummary';

/** The review step: every choice, every panel, the itemized quote and the final actions. */
export function ReviewStep() {
  const product = useProduct();
  const actions = useConfiguratorActions();
  const designStepId = product.steps.find((step) => step.kind === 'design')?.id;

  const editPanel = (sectionId: string) => {
    actions.selectSection(sectionId);
    if (designStepId) actions.setStep(designStepId);
  };

  return (
    <div className="@container space-y-7">
      <SelectionSummary />
      <PanelOverview onEdit={editPanel} />
      <QuantityField />
      <PriceBreakdown />
      <ReviewActions />
    </div>
  );
}
