import { Box } from 'lucide-react';
import { Button } from '@/ui/Button';

/** Shown instead of the 3D preview when WebGL is unavailable or the model failed to load. */
export function ViewerUnavailable({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="grid size-full place-items-center p-4 text-center">
      <div className="flex max-w-xs flex-col items-center gap-2">
        <Box aria-hidden="true" className="text-ink-subtle size-6" />
        <p className="text-ink text-sm font-semibold">3D preview unavailable</p>
        <p className="text-ink-muted hidden text-xs @xs:block">
          Your design is safe – you can keep editing every panel in 2D.
        </p>
        {onRetry && (
          <Button size="sm" onClick={onRetry} className="mt-1">
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
