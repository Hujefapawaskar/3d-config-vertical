import { Check, Copy } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { copyText } from '@/features/review/clipboard';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { shortcutLabel } from '@/ui/shortcuts';

interface ShareLinkDialogProps {
  /** The link to show; null keeps the dialog closed. */
  url: string | null;
  onClose: () => void;
}

/** Shows a saved design's link in a copy field – the fallback when automatic copying is blocked. */
export function ShareLinkDialog({ url, onClose }: ShareLinkDialogProps) {
  return (
    <Dialog
      open={url !== null}
      onClose={onClose}
      title="Share your design"
      description="Anyone with this link can open a copy of your design."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      {url && <ShareLinkField url={url} />}
    </Dialog>
  );
}

type CopyResult = 'idle' | 'copied' | 'manual';

function ShareLinkField({ url }: { url: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<CopyResult>('idle');
  const id = useId();

  const copy = async () => {
    if (await copyText(url)) {
      setResult('copied');
      return;
    }
    inputRef.current?.select();
    setResult('manual');
  };

  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-ink-muted text-xs font-medium">
        Design link
      </label>
      <div className="mt-1 flex gap-2">
        <input
          ref={inputRef}
          id={id}
          readOnly
          value={url}
          data-autofocus
          onFocus={(event) => event.currentTarget.select()}
          className="border-line bg-canvas text-ink focus-visible:outline-accent h-10 min-w-0 flex-1 rounded-lg border px-3 text-sm focus-visible:outline-2"
        />
        <Button
          variant="primary"
          icon={
            result === 'copied' ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )
          }
          onClick={() => void copy()}
        >
          {result === 'copied' ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p role="status" className="text-ink-muted mt-2 min-h-4 text-xs">
        {result === 'manual' && `Press ${shortcutLabel('Mod+C')} to copy the selected link.`}
        {result === 'copied' && 'Link copied to the clipboard.'}
      </p>
    </div>
  );
}
