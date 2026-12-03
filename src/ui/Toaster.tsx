import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';
import { toast as toastApi, useToasts, type Toast } from '@/ui/toast';

const TONES = {
  success: { Icon: CircleCheck, className: 'text-success' },
  error: { Icon: CircleAlert, className: 'text-danger' },
  info: { Icon: Info, className: 'text-accent' },
} as const;

interface PresentToast {
  toast: Toast;
  /** Dismissed from the store; stays rendered until its exit animation ends. */
  leaving: boolean;
}

/** Merges the store's toasts into the rendered list, keeping removed ones in place as `leaving`. */
function reconcileToasts(rendered: readonly PresentToast[], toasts: readonly Toast[]): PresentToast[] {
  const live = new Map(toasts.map((toast) => [toast.id, toast]));
  const kept = rendered.map((item) => {
    const current = live.get(item.toast.id);
    return current ? { toast: current, leaving: false } : { ...item, leaving: true };
  });
  const known = new Set(rendered.map((item) => item.toast.id));
  const added = toasts.filter((toast) => !known.has(toast.id)).map((toast) => ({ toast, leaving: false }));
  return [...kept, ...added];
}

interface ToasterProps {
  /** Position classes; defaults to the bottom-right corner. */
  className?: string;
}

/** Renders the app's notifications (see `toast` in ui/toast) in a polite live region. Mount once. */
export function Toaster({ className = 'right-4 bottom-4' }: ToasterProps) {
  const toasts = useToasts();
  const [items, setItems] = useState<PresentToast[]>(() => reconcileToasts([], toasts));
  const [syncedToasts, setSyncedToasts] = useState(toasts);
  if (syncedToasts !== toasts) {
    setSyncedToasts(toasts);
    setItems((current) => reconcileToasts(current, toasts));
  }

  const removeItem = useCallback(
    (id: string) => setItems((current) => current.filter((item) => item.toast.id !== id)),
    [],
  );

  return (
    <section
      aria-label="Notifications"
      className={cn('pointer-events-none fixed z-[60] w-[22rem] max-w-[calc(100%-2rem)]', className)}
    >
      <ol aria-live="polite" className="flex flex-col gap-2">
        {items.map(({ toast, leaving }) => (
          <ToastCard key={toast.id} toast={toast} leaving={leaving} onExited={removeItem} />
        ))}
      </ol>
    </section>
  );
}

interface ToastCardProps {
  toast: Toast;
  leaving: boolean;
  onExited: (id: string) => void;
}

function ToastCard({ toast, leaving, onExited }: ToastCardProps) {
  const ref = useRef<HTMLLIElement>(null);
  const { Icon, className: toneClassName } = TONES[toast.tone];

  useGSAP(() => {
    if (ref.current && !prefersReducedMotion()) {
      gsap.from(ref.current, {
        autoAlpha: 0,
        y: 16,
        scale: 0.97,
        duration: 0.28,
        ease: 'power3.out',
        clearProps: 'transform,opacity,visibility',
      });
    }
  });

  useGSAP(
    () => {
      if (!leaving) return;
      if (!ref.current || prefersReducedMotion()) {
        onExited(toast.id);
        return;
      }
      gsap.to(ref.current, {
        autoAlpha: 0,
        x: 32,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => onExited(toast.id),
      });
    },
    { dependencies: [leaving] },
  );

  return (
    <li
      ref={ref}
      inert={leaving}
      className="border-line bg-surface shadow-panel pointer-events-auto flex items-start gap-3 rounded-xl border py-3 pr-2 pl-3.5"
    >
      <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', toneClassName)} />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-ink text-sm font-semibold">{toast.title}</p>
        {toast.description && (
          <p className="text-ink-muted mt-0.5 text-sm break-words">{toast.description}</p>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              toastApi.dismiss(toast.id);
            }}
            className="text-accent hover:text-accent-strong focus-visible:outline-accent mt-1.5 rounded text-sm font-semibold hover:underline focus-visible:outline-2"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <IconButton label="Dismiss notification" size="sm" onClick={() => toastApi.dismiss(toast.id)}>
        <X aria-hidden="true" className="size-4" />
      </IconButton>
    </li>
  );
}
