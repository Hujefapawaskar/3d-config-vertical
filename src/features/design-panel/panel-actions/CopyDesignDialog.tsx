import { useState } from 'react';
import { useConfiguratorStoreApi, useProduct } from '@/core/store/hooks';
import { notifyWithUndo } from '@/features/design-panel/notifyWithUndo';
import { SectionThumbnail } from '@/features/design-panel/SectionThumbnail';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { CheckboxField } from '@/ui/form';

interface CopyDesignDialogProps {
  open: boolean;
  sourceSectionId: string;
  onClose: () => void;
}

const DESCRIPTION =
  'The background and elements of the panels you pick are replaced. Elements are resized to fit each panel.';

const plural = (count: number) => `${count} ${count === 1 ? 'panel' : 'panels'}`;

/**
 * Copies the edited panel's design to other panels. Panels of the same group are suggested;
 * the store rescales the elements to every target panel, so nothing is stretched.
 */
export function CopyDesignDialog({ open, sourceSectionId, onClose }: CopyDesignDialogProps) {
  const product = useProduct();
  const store = useConfiguratorStoreApi();
  // null = the suggestion; set once the customer changes the selection.
  const [picked, setPicked] = useState<string[] | null>(null);

  const source = product.sections.find((section) => section.id === sourceSectionId);
  const targets = product.sections.filter((section) => section.id !== sourceSectionId);
  const suggested = targets
    .filter((section) => section.groupId === source?.groupId)
    .map((section) => section.id);
  const selected = picked ?? suggested;

  const close = () => {
    setPicked(null);
    onClose();
  };

  const copy = () => {
    store.getState().actions.copySectionDesign(sourceSectionId, selected);
    notifyWithUndo(
      store,
      `Design copied to ${plural(selected.length)}`,
      'Elements were resized to fit each panel.',
    );
    close();
  };

  const toggle = (sectionId: string, checked: boolean) =>
    setPicked(checked ? [...selected, sectionId] : selected.filter((id) => id !== sectionId));

  return (
    <Dialog
      open={open}
      onClose={close}
      title={`Copy the ${source?.label ?? 'panel'} design`}
      description={DESCRIPTION}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" disabled={selected.length === 0} onClick={copy} data-autofocus>
            {selected.length > 0 ? `Copy to ${plural(selected.length)}` : 'Copy'}
          </Button>
        </>
      }
    >
      <div className="mt-5 flex flex-col gap-4">
        {product.sectionGroups.map((group) => {
          const sections = targets.filter((section) => section.groupId === group.id);
          if (sections.length === 0) return null;
          return (
            <fieldset key={group.id} className="flex min-w-0 flex-col gap-2">
              <legend className="text-ink-muted mb-2 text-xs font-semibold">{group.label}</legend>
              <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                {sections.map((section) => (
                  <CheckboxField
                    key={section.id}
                    variant="card"
                    // The group legend names the kind of panel ("Valances"), so "Front" suffices.
                    label={section.shortLabel}
                    checked={selected.includes(section.id)}
                    onChange={(checked) => toggle(section.id, checked)}
                    media={
                      <SectionThumbnail
                        sectionId={section.id}
                        pixelWidth={56}
                        className="h-8 w-14 shrink-0"
                      />
                    }
                  />
                ))}
              </div>
            </fieldset>
          );
        })}
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setPicked(targets.map((section) => section.id))}>
            Select all
          </Button>
          <Button size="sm" variant="ghost" disabled={selected.length === 0} onClick={() => setPicked([])}>
            Select none
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
