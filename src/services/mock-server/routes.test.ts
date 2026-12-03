import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseConfiguration } from '@/core/configuration/schema';
import { canopyTent } from '@/products/canopy-tent/product';
import { buildPricingRequest } from '@/services/api/pricingRequest';
import {
  createConfigurationApi,
  createPricingApi,
  createProductionDocumentApi,
  createUploadApi,
} from '@/services/api/endpoints';
import { createHttpClient } from '@/services/api/httpClient';
import { createMockFetch } from '@/services/mock-server/mockFetch';
import { routes } from '@/services/mock-server/routes';
import { getRecord } from '@/services/mock-server/storage';
import { settle } from '@/test/fakeTimers';
import { blankConfiguration, imageLayer, withLayers } from '@/test/fixtures';

/** IndexedDB does not exist in Node: the mock backend's storage becomes an in-memory map. */
vi.mock('@/services/mock-server/storage', () => {
  const records = new Map<string, unknown>();
  return {
    putRecord: vi.fn(
      async (kind: string, id: string, value: unknown) => void records.set(`${kind}:${id}`, value),
    ),
    getRecord: vi.fn(async (kind: string, id: string) => records.get(`${kind}:${id}`)),
  };
});

const http = createHttpClient({
  baseUrl: 'https://configurator.example/api',
  fetch: createMockFetch(routes),
});
const pricing = createPricingApi(http);
const configurations = createConfigurationApi(http);
const uploads = createUploadApi(http);
const documents = createProductionDocumentApi(http);

const configuration = withLayers(blankConfiguration(), { 'roof-front': [imageLayer()] });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  // The share link is built from the page the configurator runs on.
  vi.stubGlobal('window', { location: { href: 'https://shop.example/pages/custom-tent?utm=mail#top' } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('POST /pricing/quote', () => {
  it('prices a valid request', async () => {
    const quote = await settle(pricing.quote(buildPricingRequest(canopyTent, configuration)));
    expect(quote).toMatchObject({ productId: 'canopy-tent', currency: 'USD', unitPrice: 69900 + 3000 });
    expect(quote.quoteId).toMatch(/^qte_/);
  });

  it('answers 400 for a malformed request', async () => {
    const invalid = { ...buildPricingRequest(canopyTent, configuration), quantity: 0 };
    await expect(settle(pricing.quote(invalid))).rejects.toMatchObject({
      status: 400,
      code: 'invalid_request',
    });
  });

  it('answers 404 for an unknown product and 422 for options that are not sold', async () => {
    const request = buildPricingRequest(canopyTent, configuration);
    await expect(settle(pricing.quote({ ...request, productId: 'flag' }))).rejects.toMatchObject({
      status: 404,
      code: 'unknown_product',
    });
    await expect(settle(pricing.quote({ ...request, options: { size: '10x10' } }))).rejects.toMatchObject({
      status: 422,
      code: 'unknown_variant',
    });
  });
});

describe('/configurations', () => {
  it('saves an immutable snapshot under a new id, with a link back to it', async () => {
    const saved = await settle(configurations.save(configuration));

    expect(saved.configurationId).toMatch(/^cfg_/);
    expect(saved.configurationId).not.toBe(configuration.id);
    const link = new URL(saved.shareUrl);
    expect(link.origin + link.pathname).toBe('https://shop.example/pages/custom-tent');
    expect(Object.fromEntries(link.searchParams)).toEqual({
      product: 'canopy-tent',
      design: saved.configurationId,
    });
  });

  it('gives every save its own id and returns the stored snapshot carrying it', async () => {
    const first = await settle(configurations.save(configuration));
    const second = await settle(configurations.save(configuration));
    expect(second.configurationId).not.toBe(first.configurationId);

    const loaded = await settle(configurations.load(first.configurationId));
    expect(loaded.savedAt).toBe(first.savedAt);
    expect(parseConfiguration(loaded.configuration, canopyTent)).toEqual({
      ...configuration,
      id: first.configurationId,
    });
  });

  it('answers 400 for an invalid configuration and 404 for an unknown id', async () => {
    await expect(settle(configurations.save({ ...configuration, quantity: 0 }))).rejects.toMatchObject({
      status: 400,
      code: 'invalid_configuration',
    });
    await expect(settle(configurations.load('cfg_missing'))).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    });
  });
});

describe('POST /uploads', () => {
  it('stores an image and returns where production can fetch it', async () => {
    const file = new Blob([new Uint8Array(2048)], { type: 'image/png' });
    const upload = await settle(uploads.upload(file, 'logo.png'));
    expect(upload).toMatchObject({ byteSize: 2048, url: expect.stringMatching(/^blob:/) });
    const stored = await getRecord<Blob>('upload', upload.uploadId);
    expect(stored?.size).toBe(2048);
  });

  it('answers 415 for a file that is not an image', async () => {
    const file = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    await expect(settle(uploads.upload(file, 'brief.pdf'))).rejects.toMatchObject({
      status: 415,
      code: 'unsupported_type',
    });
  });

  it('answers 413 for a file over 25 MB', async () => {
    const file = new Blob([new Uint8Array(25 * 1024 * 1024 + 1)], { type: 'image/png' });
    await expect(settle(uploads.upload(file, 'huge.png'))).rejects.toMatchObject({
      status: 413,
      code: 'file_too_large',
    });
  });
});

describe('POST /production-documents', () => {
  it('stores the PDF against its configuration', async () => {
    const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const proof = await settle(documents.upload('cfg_snapshot', pdf, 'proof.pdf'));
    expect(proof).toMatchObject({ configurationId: 'cfg_snapshot', url: expect.stringMatching(/^blob:/) });
    expect(proof.documentId).toMatch(/^doc_/);
  });
});
