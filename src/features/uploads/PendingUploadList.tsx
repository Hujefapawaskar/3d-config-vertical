import { LoaderCircle } from 'lucide-react';
import { useProduct } from '@/core/store/hooks';
import { usePendingUploads } from '@/features/uploads/useImageUploads';
import { cn } from '@/ui/cn';

/** The files still on their way, each with the panel it will land on. */
export function PendingUploadList({ className }: { className?: string }) {
  const pending = usePendingUploads();
  const product = useProduct();
  const labelOf = (sectionId: string) =>
    product.sections.find((section) => section.id === sectionId)?.label ?? sectionId;

  return (
    <>
      {/* Always mounted, so screen readers reliably announce when uploads start. */}
      <p role="status" className="sr-only">
        {pending.length > 0 && `Uploading ${pending.length} ${pending.length === 1 ? 'image' : 'images'}…`}
      </p>
      {pending.length > 0 && (
        <ul aria-label="Uploads in progress" className={cn('flex flex-col gap-1.5', className)}>
          {pending.map((upload) => (
            <li
              key={upload.id}
              className="border-line bg-canvas text-ink-muted flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
            >
              <LoaderCircle aria-hidden className="text-accent size-3.5 shrink-0 animate-spin" />
              <span className="text-ink min-w-0 truncate font-medium">{upload.fileName}</span>
              <span className="ml-auto shrink-0">Adding to {labelOf(upload.sectionId)}…</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
