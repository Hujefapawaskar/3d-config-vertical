import { cn } from '@/ui/cn';

/** Placeholder shown while server data (e.g. a price) loads; sized like the final content to avoid layout shift. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('bg-line inline-block animate-pulse rounded-md', className)} />
  );
}
