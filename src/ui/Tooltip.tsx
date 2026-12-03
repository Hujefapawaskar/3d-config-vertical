import { useEffect, useRef, useState, type ReactElement } from 'react';
import { cn } from '@/ui/cn';

const OPEN_DELAY_MS = 350;

interface TooltipProps {
  /** Short text. The trigger carries the same accessible name, so the bubble is visual only. */
  content: string;
  /** Keyboard shortcut shown as a key hint, e.g. "Ctrl+Z". */
  shortcut?: string;
  children: ReactElement;
  className?: string;
}

/**
 * Tooltip for icon buttons: appears on mouse hover or keyboard focus (not on touch or click),
 * disappears on leave, blur, press or Escape. Put the label in the trigger's aria-label and
 * the shortcut in aria-keyshortcuts; this component only draws them.
 */
export function Tooltip({ content, shortcut, children, className }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), OPEN_DELAY_MS);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span
      className={cn('relative inline-flex', className)}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') show();
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) show();
      }}
      onBlur={hide}
      onKeyDown={(event) => {
        if (event.key === 'Escape') hide();
      }}
    >
      {children}
      {open && (
        <span
          aria-hidden="true"
          className="bg-ink pointer-events-none absolute top-full left-1/2 z-50 mt-2 flex -translate-x-1/2 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap text-white shadow-lg"
        >
          {content}
          {shortcut && (
            <kbd className="rounded bg-white/15 px-1 font-sans text-[11px] text-white/85">{shortcut}</kbd>
          )}
        </span>
      )}
    </span>
  );
}
