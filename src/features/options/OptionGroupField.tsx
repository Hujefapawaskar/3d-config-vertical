import { useId, useMemo } from 'react';
import { selectedValueIds } from '@/core/configuration/options';
import type { OptionGroup } from '@/core/model/product';
import { useConfigurator, useConfiguratorActions } from '@/core/store/hooks';
import { OptionChoice } from '@/features/options/OptionChoice';
import { SwatchChoice } from '@/features/options/SwatchChoice';
import { cn } from '@/ui/cn';

const LAYOUTS: Record<OptionGroup['display'], string> = {
  cards: 'grid gap-2',
  swatches: 'flex flex-wrap gap-x-3 gap-y-2',
  list: 'divide-y divide-line overflow-hidden rounded-xl border border-line',
};

/** Card grids follow the width of their container: one column in the sidebar, more on tablets. */
function cardColumns(count: number): string {
  if (count >= 3) return '@xl:grid-cols-3';
  if (count === 2) return '@md:grid-cols-2';
  return '';
}

/** One option group (size, frame, add-ons…), rendered according to its `display` hint. */
export function OptionGroupField({ group }: { group: OptionGroup }) {
  const options = useConfigurator((state) => state.configuration.options);
  const actions = useConfiguratorActions();
  const selected = useMemo(() => selectedValueIds(options, group), [options, group]);
  const id = useId();
  const multiple = group.selection === 'multi';

  const select = (valueId: string) =>
    multiple ? actions.toggleOptionValue(group.id, valueId) : actions.setOption(group.id, valueId);
  const selectedLabel =
    group.display === 'swatches'
      ? group.values.find((value) => selected.includes(value.id))?.label
      : undefined;

  return (
    <div className="@container py-5">
      <div className="mb-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id={`${id}-heading`} className="text-ink text-sm font-semibold">
            {group.label}
          </h3>
          {selectedLabel && <span className="text-ink-muted text-sm">{selectedLabel}</span>}
        </div>
        {group.description && (
          <p id={`${id}-description`} className="text-ink-muted mt-0.5 text-xs">
            {group.description}
          </p>
        )}
      </div>
      <div
        role={multiple ? 'group' : 'radiogroup'}
        aria-labelledby={`${id}-heading`}
        aria-describedby={group.description ? `${id}-description` : undefined}
        className={cn(LAYOUTS[group.display], group.display === 'cards' && cardColumns(group.values.length))}
      >
        {group.values.map((value) => {
          const choice = {
            group,
            value,
            name: `${id}-value`,
            checked: selected.includes(value.id),
            onSelect: select,
          };
          return group.display === 'swatches' ? (
            <SwatchChoice key={value.id} {...choice} />
          ) : (
            <OptionChoice key={value.id} {...choice} variant={group.display === 'cards' ? 'card' : 'row'} />
          );
        })}
      </div>
    </div>
  );
}
