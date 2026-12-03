/**
 * Short, URL-safe, prefixed identifiers ("lyr_k3j9x2f8q1"). The prefix makes ids
 * self-describing in logs, cart properties and PDFs.
 */
export function createId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const body = Array.from(bytes, (b) => (b % 36).toString(36)).join('');
  return `${prefix}_${body}`;
}
