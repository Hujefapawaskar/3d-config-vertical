import { useId, useRef, type ReactNode } from 'react';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

export interface DialogProps {
  open: boolean;
  /** Called for Escape, a click on the backdrop, or when the dialog closes itself. */
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Action buttons, right-aligned under the content. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Modal dialog on the native <dialog> element: focus trapping, Escape, the inert page
 * behind it and focus restoration on close come from the browser. Content is mounted
 * only while open; the element marked `data-autofocus` receives focus on open.
 */
export function Dialog({ open, onClose, title, description, children, footer, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useGSAP(
    () => {
      const dialog = ref.current;
      if (!dialog) return;
      if (open && !dialog.open) {
        dialog.showModal();
        dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        if (!prefersReducedMotion()) {
          gsap.from(dialog, {
            autoAlpha: 0,
            y: 12,
            scale: 0.98,
            duration: 0.2,
            ease: 'power2.out',
            clearProps: 'all',
          });
        }
      } else if (!open && dialog.open) {
        dialog.close();
      }
    },
    { dependencies: [open] },
  );

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onClick={(event) => {
        // Clicks on the backdrop target the <dialog> itself; clicks on content never do.
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        'border-line bg-surface text-ink m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border p-0 shadow-2xl',
        'backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]',
        className,
      )}
    >
      {open && (
        <div className="p-6">
          <h2 id={titleId} className="font-display text-ink text-lg font-bold">
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="text-ink-muted mt-1.5 text-sm">
              {description}
            </p>
          )}
          {children}
          {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
