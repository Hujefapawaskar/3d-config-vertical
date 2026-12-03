import { FileDown, Share2, ShieldCheck } from 'lucide-react';
import { AddToCartButton } from '@/features/checkout';
import { useProductionPdf } from '@/features/production-pdf';
import { ShareLinkDialog } from '@/features/review/ShareLinkDialog';
import { useShareDesign } from '@/features/review/useShareDesign';
import { Button } from '@/ui/Button';

/** Final actions of the review: production proof, share link and add to cart. */
export function ReviewActions() {
  const proof = useProductionPdf();
  const sharing = useShareDesign();
  const preparingProof = proof.status === 'working';

  return (
    <div className="space-y-3">
      <div className="grid gap-2 @xl:grid-cols-2">
        <Button
          variant="secondary"
          icon={<FileDown aria-hidden="true" className="size-4" />}
          loading={preparingProof}
          onClick={() => void proof.download()}
        >
          {preparingProof ? 'Preparing your proof…' : 'Download production proof (PDF)'}
        </Button>
        <Button
          variant="secondary"
          icon={<Share2 aria-hidden="true" className="size-4" />}
          loading={sharing.saving}
          onClick={() => void sharing.share()}
        >
          Save & share
        </Button>
      </div>
      {proof.status === 'error' && (
        <p role="alert" className="text-danger text-xs font-medium">
          The proof could not be created. Please try again.
        </p>
      )}
      <AddToCartButton size="lg" className="w-full" />
      <p className="text-ink-muted flex items-start gap-2 text-xs">
        <ShieldCheck aria-hidden="true" className="text-success mt-px size-4 shrink-0" />
        Your design and production proof are attached to the order, so we print exactly what you see here.
      </p>
      <ShareLinkDialog url={sharing.pendingLink} onClose={sharing.dismissLink} />
    </div>
  );
}
