import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiError, createHttpClient, isAbortError } from '@/services/api/httpClient';

const BASE_URL = 'https://api.example/v1';
const ItemSchema = z.object({ id: z.string(), count: z.number() });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** An HTTP client over a fake fetch that answers every request with `respond()`. */
function clientWith(respond: () => Response | Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => respond());
  return { http: createHttpClient({ baseUrl: BASE_URL, fetch }), fetch };
}

function requestOf(fetch: ReturnType<typeof clientWith>['fetch']): { url: string; init: RequestInit } {
  const [input, init = {}] = fetch.mock.calls[0];
  return { url: String(input), init };
}

describe('createHttpClient', () => {
  it('GETs a path below the base URL and returns the validated payload', async () => {
    const { http, fetch } = clientWith(() => json({ id: 'a', count: 2, extra: true }));
    await expect(http.get('/items/a', ItemSchema)).resolves.toEqual({ id: 'a', count: 2 });

    const { url, init } = requestOf(fetch);
    expect(url).toBe(`${BASE_URL}/items/a`);
    expect(init).toMatchObject({ method: 'GET', body: undefined, headers: undefined });
  });

  it('POSTs JSON with a content type', async () => {
    const { http, fetch } = clientWith(() => json({ id: 'b', count: 1 }));
    await http.post('/items', { name: 'tent' }, ItemSchema);

    const { init } = requestOf(fetch);
    expect(init).toMatchObject({ method: 'POST', body: '{"name":"tent"}' });
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it('POSTs FormData untouched, letting the browser set the multipart boundary', async () => {
    const { http, fetch } = clientWith(() => json({ id: 'c', count: 0 }));
    const form = new FormData();
    form.append('file', new Blob(['png']), 'logo.png');
    await http.post('/uploads', form, ItemSchema);

    const { init } = requestOf(fetch);
    expect(init.body).toBe(form);
    expect(init.headers).toBeUndefined();
  });

  it('passes the abort signal on', async () => {
    const { http, fetch } = clientWith(() => json({ id: 'd', count: 0 }));
    const controller = new AbortController();
    await http.get('/items/d', ItemSchema, { signal: controller.signal });
    expect(requestOf(fetch).init.signal).toBe(controller.signal);
  });

  it('accepts an empty 204 response', async () => {
    const { http } = clientWith(() => new Response(null, { status: 204 }));
    await expect(http.post('/ping', {}, z.null())).resolves.toBeNull();
  });

  it('rejects a response that breaks the contract', async () => {
    const { http } = clientWith(() => json({ id: 42 }));
    await expect(http.get('/items/x', ItemSchema)).rejects.toMatchObject({
      name: 'ApiError',
      status: 200,
      code: 'invalid_response',
      message: 'Unexpected response from the server.',
      details: expect.any(Array),
    });
  });

  it('turns an error body into an ApiError with its code, message and details', async () => {
    const body = {
      error: { code: 'invalid_request', message: 'Invalid pricing request.', details: ['quantity'] },
    };
    const { http } = clientWith(() => json(body, 400));
    const error = await http.get('/items/x', ItemSchema).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'invalid_request',
      message: 'Invalid pricing request.',
    });
    expect(error).toHaveProperty('details', ['quantity']);
  });

  it('reports a failed request without an error body generically', async () => {
    const { http } = clientWith(() => new Response('<h1>Bad gateway</h1>', { status: 502 }));
    await expect(http.get('/items/x', ItemSchema)).rejects.toMatchObject({
      status: 502,
      code: 'http_error',
      message: 'Request failed with status 502',
      details: null,
    });

    const { http: other } = clientWith(() => json({ message: 'nope' }, 500));
    await expect(other.get('/items/x', ItemSchema)).rejects.toMatchObject({
      code: 'http_error',
      details: { message: 'nope' },
    });
  });

  it('turns a network failure into a "network_error" ApiError', async () => {
    const failure = new TypeError('fetch failed');
    const { http } = clientWith(() => Promise.reject(failure));
    await expect(http.get('/items/x', ItemSchema)).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'network_error',
      details: failure,
    });
  });

  it('lets an abort through unchanged', async () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    const { http } = clientWith(() => Promise.reject(abort));
    const error = await http.get('/items/x', ItemSchema).catch((reason: unknown) => reason);
    expect(error).toBe(abort);
    expect(isAbortError(error)).toBe(true);
  });
});

describe('isAbortError', () => {
  it('recognizes only DOMException aborts', () => {
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true);
    expect(isAbortError(new DOMException('Timed out', 'TimeoutError'))).toBe(false);
    expect(isAbortError(new Error('AbortError'))).toBe(false);
    expect(isAbortError(new ApiError('Aborted', 0, 'network_error'))).toBe(false);
    expect(isAbortError(null)).toBe(false);
  });
});
