import type { SectionDefinition } from '@/core/model/product';
import { useConfiguratorActions, useUi } from '@/core/store/hooks';
import { SectionThumbnail } from '@/features/design-panel/SectionThumbnail';
import { cn } from '@/ui/cn';

interface PanelButtonProps {
  section: SectionDefinition;
  active: boolean;
  hasArtwork: boolean;
  /** Height / width of the thumbnail box. */
  thumbnailAspect: number;
}

/** One panel of the picker: live thumbnail, short name and a dot when it carries artwork. */
export function PanelButton({ section, active, hasArtwork, thumbnailAspect }: PanelButtonProps) {
  const actions = useConfiguratorActions();
  // Also true while the pointer is over this panel on the 3D model.
  const pointedAt = useUi((ui) => ui.hoveredSectionId === section.id);
  const highlight = () => actions.hoverSection(section.id);
  const clearHighlight = () => actions.hoverSection(null);

  return (
    <button
      type="button"
      aria-pressed={active}
      title={section.label}
      onClick={() => actions.selectSection(section.id)}
      onPointerEnter={highlight}
      onPointerLeave={clearHighlight}
      onFocus={highlight}
      onBlur={clearHighlight}
      className={cn(
        'relative flex min-w-0 flex-col gap-1 rounded-xl border p-1 pb-1.5 text-xs font-medium transition-colors',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2',
        active
          ? 'border-accent bg-accent-soft text-accent shadow-[inset_0_0_0_1px_var(--color-accent)]'
          : pointedAt
            ? 'border-line-strong bg-canvas text-ink'
            : 'border-line bg-surface text-ink-muted',
      )}
    >
      <span
        className="bg-canvas block w-full rounded-lg p-1"
        style={{ aspectRatio: `1 / ${thumbnailAspect}` }}
      >
        <SectionThumbnail sectionId={section.id} pixelWidth={96} className="size-full" />
      </span>
      <span className="truncate">
        {section.shortLabel}
        {hasArtwork && <span className="sr-only">, has artwork</span>}
      </span>
      {hasArtwork && (
        <span
          aria-hidden
          className="bg-accent ring-surface absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
        />
      )}
    </button>
  );
}
