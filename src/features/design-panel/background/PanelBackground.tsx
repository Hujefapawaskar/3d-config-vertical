import {
  useConfigurator,
  useConfiguratorActions,
  useConfiguratorStoreApi,
  useProduct,
  useUi,
} from '@/core/store/hooks';
import { notifyWithUndo } from '@/features/design-panel/notifyWithUndo';
import { ToolSection } from '@/features/design-panel/ToolSection';
import { Button } from '@/ui/Button';
import { ColorPicker } from '@/ui/form';

/** Background colour of the edited panel, with shortcuts to use it on its group or everywhere. */
export function PanelBackground() {
  const product = useProduct();
  const store = useConfiguratorStoreApi();
  const actions = useConfiguratorActions();
  const sectionId = useUi((ui) => ui.activeSectionId);
  const background = useConfigurator(
    (state) => state.configuration.sections[sectionId]?.background ?? '#ffffff',
  );

  const section = product.sections.find((candidate) => candidate.id === sectionId);
  const group = product.sectionGroups.find((candidate) => candidate.id === section?.groupId);
  const groupIds = product.sections
    .filter((candidate) => candidate.groupId === group?.id)
    .map(({ id }) => id);
  const allIds = product.sections.map(({ id }) => id);

  const groupMatches = useConfigurator((state) =>
    usesColor(state.configuration.sections, groupIds, background),
  );
  const allMatch = useConfigurator((state) => usesColor(state.configuration.sections, allIds, background));

  const apply = (ids: readonly string[], target: string) => {
    actions.applyBackground(background, ids);
    notifyWithUndo(store, `Colour applied to ${target}`);
  };

  return (
    <ToolSection title="Background colour">
      <ColorPicker
        label="Background colour"
        hideLabel
        palette={product.design.palette}
        value={background}
        onChange={(color) => actions.setSectionBackground(sectionId, color)}
      />
      <div className="flex flex-wrap gap-2">
        {group && (
          <Button
            size="sm"
            disabled={groupMatches}
            onClick={() => apply(groupIds, `all ${group.label.toLowerCase()}`)}
          >
            Apply to all {group.label.toLowerCase()}
          </Button>
        )}
        <Button size="sm" disabled={allMatch} onClick={() => apply(allIds, 'all panels')}>
          Apply to all panels
        </Button>
      </div>
    </ToolSection>
  );
}

function usesColor(
  sections: Record<string, { background: string } | undefined>,
  ids: readonly string[],
  color: string,
): boolean {
  return ids.every((id) => sections[id]?.background === color);
}
