import { Fragment, useMemo } from 'react';
import { describeSelections } from '@/core/configuration/summary';
import {
  useConfigurator,
  useConfiguratorActions,
  useConfiguratorStoreApi,
  useProduct,
} from '@/core/store/hooks';
import { Button } from '@/ui/Button';

/** The chosen options, grouped by the wizard step that sets them, each group with an Edit shortcut. */
export function SelectionSummary() {
  const product = useProduct();
  const store = useConfiguratorStoreApi();
  const actions = useConfiguratorActions();
  const options = useConfigurator((state) => state.configuration.options);

  const groups = useMemo(() => {
    // describeSelections only reads the options: recomputing on option changes is enough,
    // and design edits (e.g. a drag in the 2D editor) never re-render this summary.
    const rows = describeSelections(product, { ...store.getState().configuration, options });
    const stepOfGroup = new Map(product.options.map((group) => [group.id, group.stepId]));
    return product.steps
      .map((step) => ({ step, rows: rows.filter((row) => stepOfGroup.get(row.groupId) === step.id) }))
      .filter((group) => group.rows.length > 0);
  }, [product, store, options]);

  return (
    <div>
      <h3 className="text-ink text-sm font-semibold">Your selections</h3>
      <div className="divide-line border-line mt-3 divide-y rounded-xl border">
        {groups.map(({ step, rows }) => (
          <div key={step.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-ink-muted text-[11px] font-semibold tracking-wide uppercase">
                {step.label}
              </h4>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Edit ${step.label}`}
                onClick={() => actions.setStep(step.id)}
              >
                Edit
              </Button>
            </div>
            <dl className="mt-1 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
              {rows.map((row) => (
                <Fragment key={row.groupId}>
                  <dt className="text-ink-muted">{row.label}</dt>
                  <dd className="text-ink text-right font-medium">{row.value}</dd>
                </Fragment>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
