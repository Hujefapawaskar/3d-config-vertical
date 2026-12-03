import type { Configuration } from '@/core/model/configuration';
import {
  LoadConfigurationResponseSchema,
  ProductionDocumentResponseSchema,
  QuoteSchema,
  SaveConfigurationResponseSchema,
  UploadResponseSchema,
  type LoadConfigurationResponse,
  type PricingRequest,
  type ProductionDocumentResponse,
  type Quote,
  type SaveConfigurationResponse,
  type UploadResponse,
} from '@/services/api/contracts';
import type { HttpClient, RequestOptions } from '@/services/api/httpClient';

/** Typed endpoint groups. Each is a thin mapping of a REST route to a contract. */

export interface PricingApi {
  /** POST /pricing/quote – prices a configuration (debounced by the caller). */
  quote(request: PricingRequest, options?: RequestOptions): Promise<Quote>;
}

export interface ConfigurationApi {
  /**
   * POST /configurations – stores an immutable snapshot of the design under a NEW,
   * server-assigned id (used by the cart line, the production PDF and the share link).
   */
  save(configuration: Configuration): Promise<SaveConfigurationResponse>;
  /** GET /configurations/:id */
  load(configurationId: string): Promise<LoadConfigurationResponse>;
}

export interface UploadApi {
  /** POST /uploads (multipart) – stores the full-resolution original for production. */
  upload(file: Blob, fileName: string): Promise<UploadResponse>;
}

export interface ProductionDocumentApi {
  /** POST /production-documents (multipart) – stores the PDF and links it to the configuration. */
  upload(configurationId: string, pdf: Blob, fileName: string): Promise<ProductionDocumentResponse>;
}

export function createPricingApi(http: HttpClient): PricingApi {
  return {
    quote: (request, options) => http.post('/pricing/quote', request, QuoteSchema, options),
  };
}

export function createConfigurationApi(http: HttpClient): ConfigurationApi {
  return {
    save: (configuration) => http.post('/configurations', configuration, SaveConfigurationResponseSchema),
    load: (configurationId) =>
      http.get(`/configurations/${encodeURIComponent(configurationId)}`, LoadConfigurationResponseSchema),
  };
}

export function createUploadApi(http: HttpClient): UploadApi {
  return {
    upload(file, fileName) {
      const form = new FormData();
      form.append('file', file, fileName);
      return http.post('/uploads', form, UploadResponseSchema);
    },
  };
}

export function createProductionDocumentApi(http: HttpClient): ProductionDocumentApi {
  return {
    upload(configurationId, pdf, fileName) {
      const form = new FormData();
      form.append('configurationId', configurationId);
      form.append('file', pdf, fileName);
      return http.post('/production-documents', form, ProductionDocumentResponseSchema);
    },
  };
}
