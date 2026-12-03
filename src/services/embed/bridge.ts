import {
  EMBED_PROTOCOL,
  HostMessageSchema,
  type HostMessage,
  type OutgoingMessage,
} from '@/services/embed/protocol';

/**
 * iframe side of the embed integration.
 *
 * The host page adds `?embed=1&parentOrigin=<its origin>` to the iframe URL (embed.js
 * does this). We only ever post to that origin and only accept messages from it; an
 * optional allow-list (VITE_ALLOWED_PARENT_ORIGINS) restricts which shops may embed.
 */

export interface EmbedContext {
  embedded: boolean;
  parentOrigin: string | null;
}

function allowedOrigins(): string[] | null {
  const raw = import.meta.env.VITE_ALLOWED_PARENT_ORIGINS;
  return raw
    ? raw
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : null;
}

let cached: EmbedContext | null = null;

export function getEmbedContext(): EmbedContext {
  if (cached) return cached;
  const params = new URLSearchParams(window.location.search);
  const inFrame = window.parent !== window;
  let parentOrigin = params.get('parentOrigin');
  if (parentOrigin) {
    try {
      parentOrigin = new URL(parentOrigin).origin;
    } catch {
      parentOrigin = null;
    }
  }
  const allowList = allowedOrigins();
  if (parentOrigin && allowList && !allowList.includes(parentOrigin)) parentOrigin = null;
  cached = {
    embedded: inFrame && (params.get('embed') === '1' || parentOrigin !== null),
    parentOrigin: inFrame ? parentOrigin : null,
  };
  return cached;
}

/** Sends a message to the host page (no-op when not embedded or the host is unknown). */
export function postToHost(message: OutgoingMessage): boolean {
  const { parentOrigin } = getEmbedContext();
  if (!parentOrigin) return false;
  window.parent.postMessage({ protocol: EMBED_PROTOCOL, ...message }, parentOrigin);
  return true;
}

/** Subscribes to validated messages from the host page. */
export function onHostMessage(handler: (message: HostMessage) => void): () => void {
  const listener = (event: MessageEvent) => {
    const { parentOrigin } = getEmbedContext();
    if (!parentOrigin || event.origin !== parentOrigin || event.source !== window.parent) return;
    const parsed = HostMessageSchema.safeParse(event.data);
    if (parsed.success) handler(parsed.data);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}

/** Reports the document height to the host so the iframe can be sized without scrollbars. */
export function startAutoResize(): () => void {
  if (!getEmbedContext().parentOrigin) return () => undefined;
  // Measure the app's own box: the document's scrollHeight never drops below the iframe's
  // viewport, so once the host had grown the iframe, it could never shrink again.
  const content = document.getElementById('root') ?? document.body;
  let frame = 0;
  let lastHeight = -1;
  const report = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const height = Math.ceil(content.getBoundingClientRect().height);
      if (height !== lastHeight) {
        lastHeight = height;
        postToHost({ type: 'resize', payload: { height } });
      }
    });
  };
  const observer = new ResizeObserver(report);
  observer.observe(content);
  report();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}
