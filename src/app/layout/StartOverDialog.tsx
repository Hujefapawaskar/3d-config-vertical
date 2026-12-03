import { useConfiguratorActions, useProduct } from '@/core/store/hooks';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { toast } from '@/ui/toast';

interface StartOverDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Confirms "Start over": options and panels go back to the starter design (a single undo
 * step, offered right away in the toast) and the wizard returns to its first step.
 */
export function StartOverDialog({ open, onClose }: StartOverDialogProps) {
  const product = useProduct();
  const actions = useConfiguratorActions();

  const startOver = () => {
    actions.resetConfiguration({ starter: true });
    const firstStep = product.steps.at(0);
    if (firstStep) actions.setStep(firstStep.id);
    toast.show({
      tone: 'info',
      title: 'Started over',
      description: 'Changed your mind? Your previous design is one undo away.',
      action: { label: 'Undo', onClick: () => actions.undo() },
    });
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={startOver}
      tone="danger"
      title="Start over?"
      description="All options and panel designs go back to the starting point. You can undo this afterwards."
      confirmLabel="Start over"
      cancelLabel="Keep my design"
    />
  );
}
