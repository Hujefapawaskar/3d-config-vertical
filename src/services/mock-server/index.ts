import { createMockFetch } from '@/services/mock-server/mockFetch';
import { routes } from '@/services/mock-server/routes';

/** The demo backend: a fetch implementation backed by in-browser route handlers. */
export const mockFetch = createMockFetch(routes);
