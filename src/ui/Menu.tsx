import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { IconButton } from '@/ui/Button';
import { cn } from '@/ui/cn';
import { navigationTarget } from '@/ui/keyboardNavigation';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  onSelect: () => void;
}

interface MenuButtonProps {
  /** Accessible name of the trigger, e.g. "More actions". */
  label: string;
  icon: ReactNode;
  items: readonly MenuItem[];
  className?: string;
}

/**
 * Icon button with a small action menu, following the WAI-ARIA menu button pattern:
 * arrow keys move between items, Escape closes and returns focus, Tab or a click outside
 * closes it.
 */
export function MenuButton({ label, icon, items, className }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    enabledItems(menuRef.current)[0]?.focus();
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [open]);

  useGSAP(
    () => {
      if (open && menuRef.current && !prefersReducedMotion()) {
        gsap.from(menuRef.current, { autoAlpha: 0, y: -4, duration: 0.14, ease: 'power1.out' });
      }
    },
    { dependencies: [open] },
  );

  const closeAndRefocus = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeAndRefocus();
      return;
    }
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    const elements = enabledItems(menuRef.current);
    const index = elements.findIndex((element) => element === document.activeElement);
    const next = navigationTarget(event.key, index, elements.length, 'vertical');
    if (next === null) return;
    event.preventDefault();
    elements[next]?.focus();
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <IconButton
        ref={triggerRef}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        active={open}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {icon}
      </IconButton>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className="border-line bg-surface shadow-panel absolute top-full right-0 z-50 mt-2 min-w-52 rounded-xl border p-1"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={item.disabled}
              onClick={() => {
                closeAndRefocus();
                item.onSelect();
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium',
                'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px]',
                'disabled:cursor-not-allowed disabled:opacity-50',
                item.tone === 'danger' ? 'text-danger hover:bg-danger/5' : 'text-ink hover:bg-canvas',
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function enabledItems(menu: HTMLElement | null): HTMLButtonElement[] {
  return menu ? Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')) : [];
}
