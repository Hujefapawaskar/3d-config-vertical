import { useCallback, useRef, useState } from 'react';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { copyText } from '@/features/review/clipboard';
import { api } from '@/services/api';
import { ApiError } from '@/services/api/httpClient';
import { toast } from '@/ui/toast';

export interface ShareDesign {
  share: () => Promise<void>;
  saving: boolean;
  /** A saved link that could not be copied automatically – show it in a ShareLinkDialog. */
  pendingLink: string | null;
  dismissLink: () => void;
}

/**
 * "Save & share": stores an immutable snapshot of the configuration through the
 * configurations API and copies its link. When the browser blocks the clipboard (common
 * inside iframes) the link is handed back so it can be shown in a dialog instead.
 */
export function useShareDesign(): ShareDesign {
  const store = useConfiguratorStoreApi();
  const [saving, setSaving] = useState(false);
  const [pendingLink, setPendingLink] = useState<string | null>(null);
  const inFlight = useRef(false);

  const share = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const { shareUrl } = await api.configurations.save(store.getState().configuration);
      if (await copyText(shareUrl)) {
        toast.success('Link copied', 'Anyone with this link can open a copy of your design.');
      } else {
        setPendingLink(shareUrl);
      }
    } catch (error) {
      const reason = error instanceof ApiError ? error.message : 'Please try again in a moment.';
      toast.error('Your design could not be saved', reason);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }, [store]);

  const dismissLink = useCallback(() => setPendingLink(null), []);

  return { share, saving, pendingLink, dismissLink };
}
