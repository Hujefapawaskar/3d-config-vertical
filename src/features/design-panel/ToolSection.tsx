import { useId, type ReactNode } from 'react';
import { cn } from '@/ui/cn';

interface ToolSectionProps {
  title: string;
  /** Short line under the title. */
  description?: ReactNode;
  /** Controls at the end of the title row. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** One titled block of the design tools; it is a labelled landmark for screen readers. */
export function ToolSection({ title, description, actions, children, className }: ToolSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn('flex min-w-0 flex-col gap-3', className)}>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h3 id={headingId} className="font-display text-ink text-sm font-semibold">
            {title}
          </h3>
          {description && <p className="text-ink-muted mt-0.5 text-xs">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
