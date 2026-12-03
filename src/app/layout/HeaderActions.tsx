import { Ellipsis, RotateCcw, Share2 } from 'lucide-react';
import { useState } from 'react';
import { StartOverDialog } from '@/app/layout/StartOverDialog';
import { ShareLinkDialog, useShareDesign } from '@/features/review';
import { Button } from '@/ui/Button';
import { MenuButton } from '@/ui/Menu';
import { Spinner } from '@/ui/Spinner';

/** "Save & share" and "Start over": buttons on desktop, a "More actions" menu on small screens. */
export function HeaderActions({ compact }: { compact: boolean }) {
  const sharing = useShareDesign();
  const [confirmingStartOver, setConfirmingStartOver] = useState(false);
  const share = () => void sharing.share();
  const startOver = () => setConfirmingStartOver(true);

  return (
    <>
      {compact ? (
        <MenuButton
          label="More actions"
          icon={
            sharing.saving ? (
              <Spinner className="size-4" label="Saving your design" />
            ) : (
              <Ellipsis aria-hidden="true" className="size-5" />
            )
          }
          items={[
            {
              id: 'share',
              label: 'Save & share',
              icon: <Share2 aria-hidden="true" className="size-4" />,
              disabled: sharing.saving,
              onSelect: share,
            },
            {
              id: 'start-over',
              label: 'Start over',
              icon: <RotateCcw aria-hidden="true" className="size-4" />,
              tone: 'danger',
              onSelect: startOver,
            },
          ]}
        />
      ) : (
        <>
          <Button
            variant="secondary"
            icon={<Share2 aria-hidden="true" className="size-4" />}
            loading={sharing.saving}
            onClick={share}
          >
            Save & share
          </Button>
          <Button
            variant="ghost"
            icon={<RotateCcw aria-hidden="true" className="size-4" />}
            onClick={startOver}
          >
            Start over
          </Button>
        </>
      )}
      <ShareLinkDialog url={sharing.pendingLink} onClose={sharing.dismissLink} />
      <StartOverDialog open={confirmingStartOver} onClose={() => setConfirmingStartOver(false)} />
    </>
  );
}
