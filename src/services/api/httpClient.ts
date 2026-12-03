import type { z } from 'zod';
import { ApiErrorBodySchema } from '@/services/api/contracts';

/** Error raised for any failed or malformed API call. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface HttpClient {
  get<T>(path: string, schema: z.ZodType<T>, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body: unknown, schema: z.ZodType<T>, options?: RequestOptions): Promise<T>;
}

/**
 * Minimal JSON/FormData client. `fetch` is injected: the real `window.fetch` in
 * production, the in-browser mock server in the demo – UI code cannot tell the difference.
 */
export function createHttpClient({
  baseUrl,
  fetch: fetchImpl,
}: {
  baseUrl: string;
  fetch: typeof fetch;
}): HttpClient {
  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    { signal }: RequestOptions = {},
  ): Promise<T> {
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        signal,
        headers: body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : undefined,
        body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      });
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw new ApiError('Network error – please check your connection.', 0, 'network_error', error);
    }

    const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const parsed = ApiErrorBodySchema.safeParse(payload);
      throw parsed.success
        ? new ApiError(
            parsed.data.error.message,
            response.status,
            parsed.data.error.code,
            parsed.data.error.details,
          )
        : new ApiError(
            `Request failed with status ${response.status}`,
            response.status,
            'http_error',
            payload,
          );
    }

    const result = schema.safeParse(payload);
    if (!result.success) {
      throw new ApiError(
        'Unexpected response from the server.',
        response.status,
        'invalid_response',
        result.error.issues,
      );
    }
    return result.data;
  }

  return {
    get: (path, schema, options) => request('GET', path, undefined, schema, options),
    post: (path, body, schema, options) => request('POST', path, body, schema, options),
  };
}
