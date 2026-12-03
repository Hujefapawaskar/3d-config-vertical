import { ImageUp, LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import { useConfigurator } from '@/core/store/hooks';
import { useFileDrop } from '@/features/uploads/useFileDrop';
import { usePendingUploads, useUploadImages } from '@/features/uploads/useImageUploads';
import { cn } from '@/ui/cn';

interface UploadDropTileProps {
  /** Panel the images are added to. */
  sectionId: string;
  className?: string;
  /** Id of the text that describes the accepted files (types and size). */
  'aria-describedby'?: string;
}

/**
 * "Upload logo" as a dashed tile: click to pick files, or drop them on it. It is disabled
 * while its uploads run; the pending files are listed by <PendingUploadList/>.
 */
export function UploadDropTile({
  sectionId,
  className,
  'aria-describedby': describedBy,
}: UploadDropTileProps) {
  const acceptedTypes = useConfigurator((state) => state.product.design.upload.acceptedTypes);
  const upload = useUploadImages();
  const uploading = usePendingUploads().length > 0;
  const inputRef = useRef<HTMLInputElement>(null);
  const { isOver, dropHandlers } = useFileDrop((files) => void upload(files, sectionId), {
    disabled: uploading,
  });

  return (
    <>
      <button
        type="button"
        disabled={uploading}
        aria-busy={uploading || undefined}
        aria-describedby={describedBy}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-3',
          'focus-visible:outline-accent text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
          'disabled:cursor-progress',
          isOver
            ? 'border-accent bg-accent-soft'
            : 'border-line-strong bg-surface enabled:hover:border-accent enabled:hover:bg-accent-soft/60',
          className,
        )}
        {...dropHandlers}
      >
        {uploading ? (
          <LoaderCircle aria-hidden className="text-accent size-6 animate-spin" />
        ) : (
          <ImageUp aria-hidden className="text-accent size-6" />
        )}
        <span className="text-ink text-sm font-semibold">{uploading ? 'Uploading…' : 'Upload logo'}</span>
        <span className="text-ink-muted text-xs">{isOver ? 'Drop to upload' : 'or drop images here'}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        accept={acceptedTypes.join(',')}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          // Cleared so choosing the same file again still triggers a change.
          event.target.value = '';
          if (files.length > 0) void upload(files, sectionId);
        }}
      />
    </>
  );
}
