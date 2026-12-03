import { vi } from 'vitest';

/**
 * Settles a promise that waits on fake timers – e.g. the mock server's simulated network
 * latency – by running every pending timer. The promise is observed before the timers run,
 * so an early rejection is never reported as unhandled.
 */
export async function settle<T>(promise: Promise<T>): Promise<T> {
  const outcome = Promise.allSettled([promise]);
  await vi.runAllTimersAsync();
  const [result] = await outcome;
  if (result.status === 'rejected') throw result.reason;
  return result.value;
}
