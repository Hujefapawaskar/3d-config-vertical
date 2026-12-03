import type { ReactNode } from 'react';
import { cn } from '@/ui/cn';

/** Small highlight label, e.g. "Most popular". */
export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'bg-accent-soft text-accent inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold',
        className,
      )}
    >
      {children}
    </span>
  );
}
