import { useMemo } from 'react';
import { isOptionGroupActive } from '@/core/configuration/options';
import { useConfigurator, useProduct } from '@/core/store/hooks';
import { OptionGroupField } from '@/features/options/OptionGroupField';
import { cn } from '@/ui/cn';
import { Collapse } from '@/ui/Collapse';

/**
 * The option groups of one wizard step, in product order. A group whose `visibleWhen`
 * condition stops being met (e.g. frame finish without a frame) folds away, and back.
 */
export function OptionsStep({ stepId, className }: { stepId: string; className?: string }) {
  const product = useProduct();
  const options = useConfigurator((state) => state.configuration.options);
  const groups = useMemo(() => product.options.filter((group) => group.stepId === stepId), [product, stepId]);

  return (
    <div className={cn('divide-line divide-y', className)}>
      {groups.map((group) => (
        <Collapse key={group.id} open={isOptionGroupActive(product, options, group)}>
          <OptionGroupField group={group} />
        </Collapse>
      ))}
    </div>
  );
}
