import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import {
  processImageUpload,
  UploadValidationError,
  validateImageFile,
} from '@/features/uploads/processImageUpload';
import { addPendingUpload, getUploadQueue, removePendingUpload } from '@/features/uploads/uploadQueue';
import { createId } from '@/lib/ids';
import { ApiError } from '@/services/api/httpClient';
import { toast } from '@/ui/toast';

/**
 * The one upload flow behind every entry point (Upload tile, file picker, stage drop):
 * validate each file, reserve free slots of the target panel, then process and upload the
 * files in parallel and add each image to the panel as soon as it is ready.
 */
export async function uploadImagesToSection(
  store: ConfiguratorStore,
  files: readonly File[],
  sectionId: string,
): Promise<void> {
  const { product } = store.getState();
  const valid = files.filter((file) => {
    try {
      validateImageFile(file, product.design.upload);
      return true;
    } catch (error) {
      notifyUploadFailed(file, error);
      return false;
    }
  });

  const accepted = valid.slice(0, freeSlots(store, sectionId));
  const skipped = valid.length - accepted.length;
  if (skipped > 0) notifyPanelFull(product.design.maxLayersPerSection, skipped);

  await Promise.all(accepted.map((file) => uploadToSection(store, file, sectionId)));
}

/** Element slots still free on a panel, counting images that are on their way to it. */
export function freeSlots(store: ConfiguratorStore, sectionId: string): number {
  const { product, configuration } = store.getState();
  const used = configuration.sections[sectionId]?.layers.length ?? 0;
  const reserved = getUploadQueue(store)
    .getState()
    .pending.filter((upload) => upload.sectionId === sectionId).length;
  return Math.max(0, product.design.maxLayersPerSection - used - reserved);
}

/** Tells the customer why nothing (or not everything) was added to a panel. */
export function notifyPanelFull(maxLayers: number, skippedFiles = 0): void {
  const limit = `A panel holds up to ${maxLayers} elements.`;
  const detail =
    skippedFiles > 0
      ? `${skippedFiles} ${skippedFiles === 1 ? 'image was' : 'images were'} not added. ${limit}`
      : `${limit} Remove one to add another.`;
  toast.error('This panel is full', detail);
}

async function uploadToSection(store: ConfiguratorStore, file: File, sectionId: string): Promise<void> {
  const queue = getUploadQueue(store);
  const id = createId('upl');
  addPendingUpload(queue, { id, fileName: file.name, sectionId });
  try {
    const { design } = store.getState().product;
    const asset = await processImageUpload(file, design.upload);
    const added = store.getState().actions.addImageLayer(sectionId, asset);
    // The panel can still fill up meanwhile (e.g. text added while the image uploaded).
    if (!added) notifyPanelFull(design.maxLayersPerSection);
  } catch (error) {
    notifyUploadFailed(file, error);
  } finally {
    removePendingUpload(queue, id);
  }
}

function notifyUploadFailed(file: File, error: unknown): void {
  // Validation and API messages are written for customers; anything else is unexpected.
  if (error instanceof UploadValidationError) {
    toast.error('Image not added', error.message);
    return;
  }
  const reason = error instanceof ApiError ? error.message : 'Please try again.';
  toast.error(`"${file.name}" could not be uploaded`, reason);
}
