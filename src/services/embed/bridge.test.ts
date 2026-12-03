import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMBED_PROTOCOL } from '@/services/embed/protocol';

type MessageListener = (event: MessageEvent) => void;

/** The parts of `window` the bridge touches: the URL, the parent frame and message events. */
function stubWindow(search: string, { inFrame = true } = {}) {
  const listeners = new Set<MessageListener>();
  const parent = { postMessage: vi.fn() };
  const fakeWindow = {
    location: { search },
    parent: parent as unknown,
    addEventListener: (_type: string, listener: MessageListener) => void listeners.add(listener),
    removeEventListener: (_type: string, listener: MessageListener) => void listeners.delete(listener),
  };
  if (!inFrame) fakeWindow.parent = fakeWindow;
  vi.stubGlobal('window', fakeWindow);
  const dispatch = (init: { origin: string; source: unknown; data: unknown }) => {
    for (const listener of listeners) listener(init as unknown as MessageEvent);
  };
  return { parent, listeners, dispatch };
}

/** The bridge caches its context per page load: every test gets a fresh module. */
const loadBridge = () => import('@/services/embed/bridge');

const SHOP = 'https://shop.example';
const embeddedBy = (origin: string) =>
  `?embed=1&parentOrigin=${encodeURIComponent(`${origin}/products/tent`)}`;

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('getEmbedContext', () => {
  it('is not embedded at the top level, whatever the URL says', async () => {
    stubWindow(embeddedBy(SHOP), { inFrame: false });
    const { getEmbedContext, postToHost } = await loadBridge();
    expect(getEmbedContext()).toEqual({ embedded: false, parentOrigin: null });
    expect(postToHost({ type: 'resize', payload: { height: 10 } })).toBe(false);
  });

  it('reduces the parent URL to its origin', async () => {
    stubWindow(embeddedBy(SHOP));
    const { getEmbedContext } = await loadBridge();
    expect(getEmbedContext()).toEqual({ embedded: true, parentOrigin: SHOP });
  });

  it('drops a malformed parent origin', async () => {
    stubWindow('?embed=1&parentOrigin=not-a-url');
    const { getEmbedContext } = await loadBridge();
    expect(getEmbedContext()).toEqual({ embedded: true, parentOrigin: null });
  });

  it('only trusts parent origins on the allow-list', async () => {
    vi.stubEnv('VITE_ALLOWED_PARENT_ORIGINS', `${SHOP}, https://other-shop.example`);
    stubWindow(embeddedBy('https://evil.example'));
    expect((await loadBridge()).getEmbedContext().parentOrigin).toBeNull();

    vi.resetModules();
    stubWindow(embeddedBy('https://other-shop.example'));
    expect((await loadBridge()).getEmbedContext().parentOrigin).toBe('https://other-shop.example');
  });
});

describe('postToHost', () => {
  it('posts versioned messages to the parent origin only', async () => {
    const { parent } = stubWindow(embeddedBy(SHOP));
    const { postToHost } = await loadBridge();
    expect(postToHost({ type: 'ready', payload: { productId: 'canopy-tent' } })).toBe(true);
    expect(parent.postMessage).toHaveBeenCalledWith(
      { protocol: EMBED_PROTOCOL, type: 'ready', payload: { productId: 'canopy-tent' } },
      SHOP,
    );
  });
});

describe('onHostMessage', () => {
  const cartResult = {
    protocol: EMBED_PROTOCOL,
    type: 'cart-result',
    payload: { requestId: 'r1', ok: true, message: 'Added' },
  };

  it('delivers valid messages from the parent window and origin', async () => {
    const { parent, dispatch } = stubWindow(embeddedBy(SHOP));
    const handler = vi.fn();
    (await loadBridge()).onHostMessage(handler);

    dispatch({ origin: SHOP, source: parent, data: cartResult });
    expect(handler).toHaveBeenCalledWith(cartResult);
  });

  it('ignores other origins, other windows and malformed messages', async () => {
    const { parent, dispatch } = stubWindow(embeddedBy(SHOP));
    const handler = vi.fn();
    (await loadBridge()).onHostMessage(handler);

    dispatch({ origin: 'https://evil.example', source: parent, data: cartResult });
    dispatch({ origin: SHOP, source: { postMessage: vi.fn() }, data: cartResult });
    dispatch({ origin: SHOP, source: parent, data: { ...cartResult, protocol: 'canopy-configurator/0' } });
    dispatch({ origin: SHOP, source: parent, data: { ...cartResult, payload: { ok: true } } });
    expect(handler).not.toHaveBeenCalled();
  });

  it('stops listening when unsubscribed', async () => {
    const { listeners } = stubWindow(embeddedBy(SHOP));
    const unsubscribe = (await loadBridge()).onHostMessage(vi.fn());
    expect(listeners.size).toBe(1);
    unsubscribe();
    expect(listeners.size).toBe(0);
  });
});
