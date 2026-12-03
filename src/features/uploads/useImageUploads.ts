import { useCallback } from 'react';
import { useStore } from 'zustand';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { uploadImagesToSection } from '@/features/uploads/uploadImages';
import { getUploadQueue, type PendingUpload } from '@/features/uploads/uploadQueue';

/** Stable callback that uploads files and adds them to a panel (see uploadImagesToSection). */
export function useUploadImages(): (files: readonly File[], sectionId: string) => Promise<void> {
  const store = useConfiguratorStoreApi();
  return useCallback((files, sectionId) => uploadImagesToSection(store, files, sectionId), [store]);
}

/** Files of this configurator that are still being processed or uploaded, oldest first. */
export function usePendingUploads(): PendingUpload[] {
  const store = useConfiguratorStoreApi();
  return useStore(getUploadQueue(store), (state) => state.pending);
}
