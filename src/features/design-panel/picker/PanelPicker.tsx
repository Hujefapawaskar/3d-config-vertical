import { useEffect, useId } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SectionDefinition, SectionGroupDefinition, Size2 } from '@/core/model/product';
import {
  useConfigurator,
  useConfiguratorActions,
  useDesignSizes,
  useProduct,
  useUi,
} from '@/core/store/hooks';
import { ActivePanelSummary } from '@/features/design-panel/picker/ActivePanelSummary';
import { PanelButton } from '@/features/design-panel/picker/PanelButton';
import { ToolSection } from '@/features/design-panel/ToolSection';

/**
 * The printable panels, grouped as the product defines them (peaks, valances…). Hovering or
 * focusing a panel highlights it on the 3D model; choosing it makes it the edited panel.
 */
export function PanelPicker() {
  const product = useProduct();
  const actions = useConfiguratorActions();
  const sizes = useDesignSizes();
  const activeSectionId = useUi((ui) => ui.activeSectionId);
  const withArtwork = useConfigurator(
    useShallow((state) =>
      state.product.sections
        .filter((section) => (state.configuration.sections[section.id]?.layers.length ?? 0) > 0)
        .map((section) => section.id),
    ),
  );

  // Leaving the step while hovering a panel must not leave it highlighted on the model.
  useEffect(() => () => actions.hoverSection(null), [actions]);

  return (
    <ToolSection
      title="Choose a panel"
      description="Point at a panel to find it on the tent, click to edit it."
    >
      {product.sectionGroups.map((group) => (
        <PanelGroup
          key={group.id}
          group={group}
          sections={product.sections.filter((section) => section.groupId === group.id)}
          sizes={sizes}
          activeSectionId={activeSectionId}
          withArtwork={withArtwork}
        />
      ))}
      <ActivePanelSummary />
    </ToolSection>
  );
}

interface PanelGroupProps {
  group: SectionGroupDefinition;
  sections: SectionDefinition[];
  sizes: Record<string, Size2>;
  activeSectionId: string;
  /** Ids of the sections that carry artwork. */
  withArtwork: readonly string[];
}

function PanelGroup({ group, sections, sizes, activeSectionId, withArtwork }: PanelGroupProps) {
  const labelId = useId();
  const aspect = thumbnailBoxAspect(sections.map((section) => sizes[section.id]));
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1.5">
      <p id={labelId} className="text-ink-subtle text-[11px] font-semibold tracking-wide uppercase">
        {group.label}
      </p>
      <div className="grid grid-cols-4 gap-2">
        {sections.map((section) => (
          <PanelButton
            key={section.id}
            section={section}
            active={section.id === activeSectionId}
            hasArtwork={withArtwork.includes(section.id)}
            thumbnailAspect={aspect}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Height / width of a group's thumbnail boxes: its tallest panel plus some air, so a row of
 * triangles and a row of thin strips both get a well-proportioned box.
 */
function thumbnailBoxAspect(sizes: ReadonlyArray<Size2 | undefined>): number {
  const tallest = Math.max(0, ...sizes.map((size) => (size ? size.height / size.width : 0)));
  return Math.min(0.8, Math.max(0.25, tallest + 0.1));
}
