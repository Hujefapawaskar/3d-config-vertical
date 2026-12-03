import {
  createConfigurationApi,
  createPricingApi,
  createProductionDocumentApi,
  createUploadApi,
} from '@/services/api/endpoints';
import { createHttpClient } from '@/services/api/httpClient';

/**
 * Composition root of the API layer.
 *
 *   VITE_API_MODE=mock (default)  requests are served by the in-browser mock backend
 *   VITE_API_MODE=live            requests go to VITE_API_BASE_URL with window.fetch
 *
 * The mock is loaded lazily, so a live build never ships it.
 */
export const API_MODE: 'mock' | 'live' = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock';
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

const mockFetch: typeof fetch = async (input, init) => {
  const { mockFetch: serve } = await import('@/services/mock-server');
  return serve(input, init);
};

const http = createHttpClient({
  baseUrl: BASE_URL,
  fetch: API_MODE === 'live' ? (input, init) => window.fetch(input, init) : mockFetch,
});

export const api = {
  pricing: createPricingApi(http),
  configurations: createConfigurationApi(http),
  uploads: createUploadApi(http),
  productionDocuments: createProductionDocumentApi(http),
};

export type Api = typeof api;
