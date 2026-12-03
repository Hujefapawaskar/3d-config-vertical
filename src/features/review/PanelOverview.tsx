import { Pencil } from 'lucide-react';
import { useId } from 'react';
import { describeSectionDesign } from '@/core/configuration/summary';
import type { SectionDefinition, Size2 } from '@/core/model/product';
import { useDesignSizes, useProduct, useSectionDesign } from '@/core/store/hooks';
import { SectionThumbnail } from '@/features/design-panel/SectionThumbnail';
import { cn } from '@/ui/cn';

/** Panels wider than this (width / height) are laid out as full-width strips. */
const STRIP_ASPECT = 2.5;

interface PanelOverviewProps {
  /** Opens a panel in the design step. */
  onEdit: (sectionId: string) => void;
}

/** Live thumbnails of every printable panel, grouped like the product (e.g. peaks, valances). */
export function PanelOverview({ onEdit }: PanelOverviewProps) {
  const product = useProduct();
  const sizes = useDesignSizes();

  return (
    <div>
      <h3 className="text-ink text-sm font-semibold">Your design</h3>
      <div className="mt-3 space-y-4">
        {product.sectionGroups.map((group) => {
          const sections = product.sections.filter((section) => section.groupId === group.id);
          const first = sections.at(0);
          const firstSize = first ? sizes[first.id] : undefined;
          const strips = firstSize !== undefined && firstSize.width / firstSize.height > STRIP_ASPECT;
          return (
            <div key={group.id}>
              <h4 className="text-ink-muted text-[11px] font-semibold tracking-wide uppercase">
                {group.label}
              </h4>
              <ul
                className={cn(
                  'mt-2 grid gap-2',
                  strips ? 'grid-cols-1 @lg:grid-cols-2' : 'grid-cols-2 @2xl:grid-cols-4',
                )}
              >
                {sections.map((section) => (
                  <li key={section.id}>
                    <PanelCard section={section} size={sizes[section.id]} strip={strips} onEdit={onEdit} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface PanelCardProps {
  section: SectionDefinition;
  size: Size2;
  strip: boolean;
  onEdit: (sectionId: string) => void;
}

/** A panel card; its title is the button, stretched over the whole card (accessible card pattern). */
function PanelCard({ section, size, strip, onEdit }: PanelCardProps) {
  const design = useSectionDesign(section.id);
  const descriptionId = useId();

  return (
    <div
      className={cn(
        'group border-line bg-surface hover:border-accent hover:shadow-panel relative rounded-xl border p-2 transition',
        'has-[:focus-visible]:outline-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
      )}
    >
      <div
        className="bg-stage overflow-hidden rounded-lg"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
      >
        <SectionThumbnail sectionId={section.id} className="size-full" pixelWidth={strip ? 720 : 360} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
        <button
          type="button"
          onClick={() => onEdit(section.id)}
          aria-describedby={design ? descriptionId : undefined}
          className="text-ink min-w-0 truncate text-left text-sm font-semibold outline-none after:absolute after:inset-0 after:rounded-xl"
        >
          {section.label}
          <span className="sr-only">, edit</span>
        </button>
        <Pencil
          aria-hidden="true"
          className="text-ink-subtle group-hover:text-accent size-3.5 shrink-0 transition-colors"
        />
      </div>
      {design && (
        <p id={descriptionId} className="text-ink-muted mt-0.5 flex items-center gap-1.5 px-0.5 text-xs">
          <span
            aria-hidden="true"
            className="border-ink/15 size-2.5 shrink-0 rounded-full border"
            style={{ backgroundColor: design.background }}
          />
          <span className="truncate">{describeSectionDesign(design)}</span>
        </p>
      )}
    </div>
  );
}
