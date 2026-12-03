import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import type * as ProcessImageUpload from '@/features/uploads/processImageUpload';
import { processImageUpload } from '@/features/uploads/processImageUpload';
import { freeSlots, uploadImagesToSection } from '@/features/uploads/uploadImages';
import { addPendingUpload, getUploadQueue } from '@/features/uploads/uploadQueue';
import { canopyTent } from '@/products/canopy-tent/product';
import { ApiError } from '@/services/api/httpClient';
import { blankConfiguration, createTestStore, imageAsset, textLayer, withLayers } from '@/test/fixtures';
import { toastStore } from '@/ui/toast';

// Decoding and uploading need a browser; what is tested here is the flow around them.
vi.mock('@/features/uploads/processImageUpload', async (importOriginal) => ({
  ...(await importOriginal<typeof ProcessImageUpload>()),
  processImageUpload: vi.fn(),
}));

const SECTION = 'roof-front';
const { maxLayersPerSection } = canopyTent.design;
const processUpload = vi.mocked(processImageUpload);

const png = (name: string) => new File([new Uint8Array(16)], name, { type: 'image/png' });

/** A store whose panel already holds `count` text elements. */
function storeWithElements(count: number): ConfiguratorStore {
  const layers = Array.from({ length: count }, (_, index) =>
    textLayer({ id: `lyr_text_${index}`, name: `Text ${index}` }),
  );
  return createTestStore(withLayers(blankConfiguration(), { [SECTION]: layers }));
}

const layerNames = (store: ConfiguratorStore) =>
  store.getState().configuration.sections[SECTION].layers.map((layer) => layer.name);
const toasts = () => toastStore.getState().toasts.map(({ title, description }) => ({ title, description }));
const pending = (store: ConfiguratorStore) => getUploadQueue(store).getState().pending;

beforeEach(() => {
  vi.useFakeTimers(); // toasts dismiss themselves on timers
  toastStore.setState({ toasts: [] });
  processUpload.mockReset();
  processUpload.mockImplementation(async (file) => imageAsset({ id: `ast_${file.name}`, name: file.name }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('uploadImagesToSection', () => {
  it('adds every image to the panel and clears the pending list', async () => {
    const store = storeWithElements(0);

    await uploadImagesToSection(store, [png('logo.png'), png('sponsor.png')], SECTION);

    expect(layerNames(store)).toEqual(['logo.png', 'sponsor.png']);
    expect(pending(store)).toEqual([]);
    expect(toasts()).toEqual([]);
  });

  it('shows the files as pending, on their panel, while they upload', async () => {
    const store = storeWithElements(0);
    const upload = uploadImagesToSection(store, [png('logo.png')], SECTION);

    expect(pending(store)).toEqual([expect.objectContaining({ fileName: 'logo.png', sectionId: SECTION })]);
    await upload;
    expect(pending(store)).toEqual([]);
  });

  it('rejects an unsupported file with a message and still adds the others', async () => {
    const store = storeWithElements(0);
    const notes = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    await uploadImagesToSection(store, [notes, png('logo.png')], SECTION);

    expect(layerNames(store)).toEqual(['logo.png']);
    expect(processUpload).toHaveBeenCalledTimes(1);
    expect(toasts()).toEqual([
      {
        title: 'Image not added',
        description: expect.stringContaining('"notes.txt" is not a supported image'),
      },
    ]);
  });

  it('adds only as many images as the panel has room for', async () => {
    const store = storeWithElements(maxLayersPerSection - 1);

    await uploadImagesToSection(store, [png('a.png'), png('b.png'), png('c.png')], SECTION);

    expect(layerNames(store)).toHaveLength(maxLayersPerSection);
    expect(layerNames(store).at(-1)).toBe('a.png');
    expect(processUpload).toHaveBeenCalledTimes(1);
    expect(toasts()).toEqual([
      {
        title: 'This panel is full',
        description: `2 images were not added. A panel holds up to ${maxLayersPerSection} elements.`,
      },
    ]);
  });

  it('tells the customer when the panel filled up while the image was uploading', async () => {
    const store = storeWithElements(maxLayersPerSection - 1);
    processUpload.mockImplementation(async (file) => {
      store.getState().actions.addTextLayer(SECTION, { text: 'Added meanwhile' });
      return imageAsset({ name: file.name });
    });

    await uploadImagesToSection(store, [png('late.png')], SECTION);

    expect(layerNames(store)).not.toContain('late.png');
    expect(toasts()).toEqual([
      {
        title: 'This panel is full',
        description: `A panel holds up to ${maxLayersPerSection} elements. Remove one to add another.`,
      },
    ]);
  });

  it('explains a failed upload with the API message, or a generic one', async () => {
    const store = storeWithElements(0);
    processUpload
      .mockRejectedValueOnce(new ApiError('The upload service is busy.', 503, 'unavailable'))
      .mockRejectedValueOnce(new Error('socket hang up'));

    await uploadImagesToSection(store, [png('first.png'), png('second.png')], SECTION);

    expect(layerNames(store)).toEqual([]);
    expect(pending(store)).toEqual([]);
    expect(toasts()).toEqual([
      { title: '"first.png" could not be uploaded', description: 'The upload service is busy.' },
      { title: '"second.png" could not be uploaded', description: 'Please try again.' },
    ]);
  });
});

describe('freeSlots', () => {
  it('counts the elements on the panel and the images still on their way to it', () => {
    const store = storeWithElements(3);
    const queue = getUploadQueue(store);
    addPendingUpload(queue, { id: 'upl_1', fileName: 'a.png', sectionId: SECTION });
    addPendingUpload(queue, { id: 'upl_2', fileName: 'b.png', sectionId: 'roof-back' });

    expect(freeSlots(store, SECTION)).toBe(maxLayersPerSection - 4);
    expect(freeSlots(store, 'roof-back')).toBe(maxLayersPerSection - 1);
  });

  it('never goes below zero', () => {
    const store = storeWithElements(maxLayersPerSection);
    addPendingUpload(getUploadQueue(store), { id: 'upl_1', fileName: 'a.png', sectionId: SECTION });

    expect(freeSlots(store, SECTION)).toBe(0);
  });

  it('keeps the uploads of different configurators apart', () => {
    const first = storeWithElements(0);
    const second = storeWithElements(0);
    addPendingUpload(getUploadQueue(first), { id: 'upl_1', fileName: 'a.png', sectionId: SECTION });

    expect(freeSlots(second, SECTION)).toBe(maxLayersPerSection);
  });
});
