import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isAbortError } from '@/services/api/httpClient';
import {
  createMockFetch,
  errorResponse,
  jsonResponse,
  type MockRoute,
} from '@/services/mock-server/mockFetch';
import { settle } from '@/test/fakeTimers';

const ORIGIN = 'https://configurator.example';

const echo = vi.fn<MockRoute['handler']>(({ method, params, url }) =>
  jsonResponse({ method, params, path: url.pathname }),
);

const routes: MockRoute[] = [
  { method: 'GET', path: '/designs/:designId/panels/:panelId', handler: echo },
  { method: 'POST', path: '/designs', handler: () => jsonResponse({ created: true }, 201) },
  {
    method: 'GET',
    path: '/broken',
    handler: () => {
      throw new Error('database offline');
    },
  },
];

const serve = createMockFetch(routes);
const body = async (response: Response): Promise<unknown> => response.json();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  echo.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createMockFetch', () => {
  it('routes by method and path, with decoded path parameters', async () => {
    const response = await settle(serve(`${ORIGIN}/api/designs/cfg%201/panels/roof-front`));
    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({
      method: 'GET',
      params: { designId: 'cfg 1', panelId: 'roof-front' },
      path: '/api/designs/cfg%201/panels/roof-front',
    });
  });

  it('serves paths given without the base path, too', async () => {
    const response = await settle(serve(`${ORIGIN}/designs`, { method: 'POST' }));
    expect(response.status).toBe(201);
  });

  it('answers 404 with an error body for an unknown route or method', async () => {
    const unknown = await settle(serve(`${ORIGIN}/api/carts`));
    expect(unknown.status).toBe(404);
    expect(await body(unknown)).toEqual({ error: { code: 'not_found', message: 'No route for GET /carts' } });

    const wrongMethod = await settle(serve(`${ORIGIN}/api/designs`, { method: 'GET' }));
    expect(wrongMethod.status).toBe(404);
  });

  it('answers 500 when a handler throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await settle(serve(`${ORIGIN}/api/broken`));
    expect(response.status).toBe(500);
    expect(await body(response)).toMatchObject({ error: { code: 'internal_error' } });
    expect(log).toHaveBeenCalledOnce();
  });

  it('simulates network latency within the configured range', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const slow = createMockFetch(routes, { latencyMs: [100, 300] });
    let answered = false;
    const pending = slow(`${ORIGIN}/api/designs`, { method: 'POST' }).then(() => (answered = true));

    await vi.advanceTimersByTimeAsync(199);
    expect(answered).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(answered).toBe(true);
  });

  it('rejects with an AbortError when the request is cancelled, before reaching the handler', async () => {
    const controller = new AbortController();
    const pending = serve(`${ORIGIN}/api/designs/a/panels/b`, { signal: controller.signal });
    controller.abort();
    const error = await settle(pending).catch((reason: unknown) => reason);
    expect(isAbortError(error)).toBe(true);
    expect(echo).not.toHaveBeenCalled();

    const alreadyAborted = serve(`${ORIGIN}/api/designs/a/panels/b`, { signal: AbortSignal.abort() });
    expect(isAbortError(await alreadyAborted.catch((reason: unknown) => reason))).toBe(true);
  });
});

describe('response helpers', () => {
  it('build JSON responses and error bodies', async () => {
    const error = errorResponse(422, 'unknown_variant', 'Not sold.', { size: '10x10' });
    expect(error.status).toBe(422);
    expect(error.headers.get('Content-Type')).toBe('application/json');
    expect(await body(error)).toEqual({
      error: { code: 'unknown_variant', message: 'Not sold.', details: { size: '10x10' } },
    });
  });
});
