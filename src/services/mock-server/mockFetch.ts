/**
 * A `fetch`-compatible function that serves requests from in-browser route handlers.
 * Handlers receive standard Request objects and return standard Responses, so they read
 * like a tiny server – and the client code talking to them is production code.
 */

export interface MockRequest {
  method: string;
  url: URL;
  params: Record<string, string>;
  request: Request;
}

export type MockHandler = (request: MockRequest) => Promise<Response> | Response;

export interface MockRoute {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** Path relative to the API base, with `:param` segments, e.g. "/configurations/:id". */
  path: string;
  handler: MockHandler;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export function errorResponse(status: number, code: string, message: string, details?: unknown): Response {
  return jsonResponse({ error: { code, message, details } }, status);
}

function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = path.split('/').filter(Boolean);
  if (patternParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(':')) params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    else if (patternParts[i] !== pathParts[i]) return null;
  }
  return params;
}

function delay(ms: number, signal: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

export function createMockFetch(
  routes: readonly MockRoute[],
  { basePath = '/api', latencyMs = [120, 380] as [number, number] } = {},
): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    // Simulated network latency keeps loading states honest in the demo.
    await delay(latencyMs[0] + Math.random() * (latencyMs[1] - latencyMs[0]), request.signal);

    const url = new URL(request.url);
    const path = url.pathname.startsWith(basePath) ? url.pathname.slice(basePath.length) : url.pathname;
    for (const route of routes) {
      if (route.method !== request.method) continue;
      const params = matchPath(route.path, path);
      if (!params) continue;
      try {
        return await route.handler({ method: request.method, url, params, request });
      } catch (error) {
        console.error('[mock-server]', error);
        return errorResponse(500, 'internal_error', 'The mock server failed to handle the request.');
      }
    }
    return errorResponse(404, 'not_found', `No route for ${request.method} ${path}`);
  };
}
