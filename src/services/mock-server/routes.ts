import { ConfigurationSchema } from '@/core/configuration/schema';
import { createId } from '@/lib/ids';
import { PricingRequestSchema } from '@/services/api/contracts';
import { CATALOGS } from '@/services/mock-server/catalog';
import { errorResponse, jsonResponse, type MockRoute } from '@/services/mock-server/mockFetch';
import { computeQuote, PricingError } from '@/services/mock-server/pricingEngine';
import { getRecord, putRecord } from '@/services/mock-server/storage';

/**
 * Route handlers of the mock backend. Each validates its input exactly like a real
 * service would (400 on malformed input, 404/422 on business errors).
 */

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

interface StoredConfiguration {
  configuration: unknown;
  savedAt: string;
}

export const routes: MockRoute[] = [
  {
    method: 'POST',
    path: '/pricing/quote',
    async handler({ request }) {
      const parsed = PricingRequestSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success)
        return errorResponse(400, 'invalid_request', 'Invalid pricing request.', parsed.error.issues);
      const catalog = CATALOGS[parsed.data.productId];
      if (!catalog)
        return errorResponse(404, 'unknown_product', `Unknown product "${parsed.data.productId}".`);
      try {
        return jsonResponse(
          computeQuote(catalog, parsed.data, { now: new Date(), quoteId: createId('qte') }),
        );
      } catch (error) {
        if (error instanceof PricingError) return errorResponse(422, error.code, error.message);
        throw error;
      }
    },
  },
  {
    method: 'POST',
    path: '/configurations',
    async handler({ request }) {
      const parsed = ConfigurationSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success)
        return errorResponse(400, 'invalid_configuration', 'Invalid configuration.', parsed.error.issues);
      // Every save is an immutable snapshot with a server-assigned id: a cart line or a
      // shared link keeps pointing at exactly what the customer saw, even if they edit on.
      const configurationId = createId('cfg');
      const savedAt = new Date().toISOString();
      const configuration = { ...parsed.data, id: configurationId };
      await putRecord<StoredConfiguration>('configuration', configurationId, { configuration, savedAt });

      const current = new URL(window.location.href);
      const shareUrl = new URL(current.pathname, current.origin);
      shareUrl.searchParams.set('product', parsed.data.productId);
      shareUrl.searchParams.set('design', configurationId);
      return jsonResponse({ configurationId, savedAt, shareUrl: shareUrl.toString() }, 201);
    },
  },
  {
    method: 'GET',
    path: '/configurations/:id',
    async handler({ params }) {
      const record = await getRecord<StoredConfiguration>('configuration', params.id);
      if (!record) return errorResponse(404, 'not_found', 'This design does not exist or has expired.');
      return jsonResponse(record);
    },
  },
  {
    method: 'POST',
    path: '/uploads',
    async handler({ request }) {
      const file = (await request.formData()).get('file');
      if (!(file instanceof Blob)) return errorResponse(400, 'missing_file', 'No file was uploaded.');
      if (!file.type.startsWith('image/'))
        return errorResponse(415, 'unsupported_type', 'Only images can be uploaded.');
      if (file.size > MAX_UPLOAD_BYTES)
        return errorResponse(413, 'file_too_large', 'Files must be 25 MB or smaller.');
      const uploadId = createId('upl');
      await putRecord('upload', uploadId, file);
      // A real backend returns a CDN URL; an object URL stands in for it during the session.
      return jsonResponse({ uploadId, url: URL.createObjectURL(file), byteSize: file.size }, 201);
    },
  },
  {
    method: 'POST',
    path: '/production-documents',
    async handler({ request }) {
      const form = await request.formData();
      const file = form.get('file');
      const configurationId = form.get('configurationId');
      if (!(file instanceof Blob) || typeof configurationId !== 'string') {
        return errorResponse(400, 'invalid_request', 'A PDF file and a configurationId are required.');
      }
      const documentId = createId('doc');
      await putRecord('production-document', documentId, { configurationId, file });
      return jsonResponse({ documentId, configurationId, url: URL.createObjectURL(file) }, 201);
    },
  },
];
