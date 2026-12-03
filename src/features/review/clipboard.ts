/**
 * Copies text to the clipboard. Resolves false instead of throwing when the browser refuses:
 * insecure context, an iframe without the clipboard-write permission, or Safari once the
 * user gesture has expired (e.g. after awaiting a request).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
