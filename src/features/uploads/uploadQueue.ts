import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';

/**
 * Files being processed and uploaded, per configurator. Kept outside the configuration
 * (they are not part of the order) but shared by every upload entry point – the Upload
 * tile and the stage drop zone show the same pending files and reserve the same panel slots.
 */
export interface PendingUpload {
  id: string;
  fileName: string;
  /** Panel the image will be added to once it is ready. */
  sectionId: string;
}

export type UploadQueue = StoreApi<{ pending: PendingUpload[] }>;

// One queue per configurator store, so several configurators on a page never mix uploads.
const queues = new WeakMap<ConfiguratorStore, UploadQueue>();

export function getUploadQueue(store: ConfiguratorStore): UploadQueue {
  let queue = queues.get(store);
  if (!queue) {
    queue = createStore(() => ({ pending: [] as PendingUpload[] }));
    queues.set(store, queue);
  }
  return queue;
}

export function addPendingUpload(queue: UploadQueue, upload: PendingUpload): void {
  queue.setState((state) => ({ pending: [...state.pending, upload] }));
}

export function removePendingUpload(queue: UploadQueue, id: string): void {
  queue.setState((state) => ({ pending: state.pending.filter((upload) => upload.id !== id) }));
}
