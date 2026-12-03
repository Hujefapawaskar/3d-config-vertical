import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmbedBridgeAdapter } from '@/services/commerce/adapters/embedBridgeAdapter';
import type { AddToCartRequest } from '@/services/commerce/types';
import { EMBED_PROTOCOL, type HostMessage, type OutgoingMessage } from '@/services/embed/protocol';

type CartResultPayload = Extract<HostMessage, { type: 'cart-result' }>['payload'];

/** A fake host page on the other side of the iframe bridge. */
const host = vi.hoisted(() => ({
  origin: 'https://shop.example' as string | null,
  posted: [] as OutgoingMessage[],
  listeners: new Set<(message: HostMessage) => void>(),
}));

vi.mock('@/services/embed/bridge', () => ({
  getEmbedContext: () => ({ embedded: true, parentOrigin: host.origin }),
  postToHost: (message: OutgoingMessage) => {
    if (!host.origin) return false;
    host.posted.push(message);
    return true;
  },
  onHostMessage: (listener: (message: HostMessage) => void) => {
    host.listeners.add(listener);
    return () => host.listeners.delete(listener);
  },
}));

const request: AddToCartRequest = {
  configurationId: 'cfg_1',
  quoteId: 'qte_1',
  currency: 'USD',
  total: 69900,
  lines: [{ variantId: 'gid://shopify/ProductVariant/301', quantity: 1, properties: { _quote_id: 'qte_1' } }],
};

function lastRequestId(): string {
  const message = host.posted.at(-1);
  if (message?.type !== 'add-to-cart') throw new Error('No add-to-cart message was posted');
  return message.payload.requestId;
}

function hostAnswers(payload: CartResultPayload): void {
  for (const listener of [...host.listeners])
    listener({ protocol: EMBED_PROTOCOL, type: 'cart-result', payload });
}

beforeEach(() => {
  host.origin = 'https://shop.example';
  host.posted = [];
  host.listeners.clear();
});

afterEach(() => vi.useRealTimers());

describe('embedBridgeAdapter', () => {
  it('hands the request and its /cart/add.js body to the host and returns its answer', async () => {
    const pending = createEmbedBridgeAdapter().addToCart(request);

    expect(host.posted[0]).toMatchObject({
      type: 'add-to-cart',
      payload: {
        request,
        shopify: { items: [{ id: 301, quantity: 1, properties: { _quote_id: 'qte_1' } }] },
      },
    });
    hostAnswers({ requestId: 'atc_someone_else', ok: false, message: 'Not this one' });
    hostAnswers({
      requestId: lastRequestId(),
      ok: true,
      message: 'Added to your cart',
      cartUrl: '/cart',
      itemCount: 4,
    });

    await expect(pending).resolves.toEqual({
      ok: true,
      message: 'Added to your cart',
      cartUrl: 'https://shop.example/cart',
      itemCount: 4,
    });
    expect(host.listeners.size).toBe(0);
  });

  it.each(['https://elsewhere.example/cart', 'javascript:alert(1)'])('never follows %s', async (cartUrl) => {
    const pending = createEmbedBridgeAdapter().addToCart(request);
    hostAnswers({ requestId: lastRequestId(), ok: true, message: 'Added to your cart', cartUrl });
    await expect(pending).resolves.toMatchObject({ ok: true, cartUrl: undefined });
  });

  it('gives up with a friendly message when the host never answers', async () => {
    vi.useFakeTimers();
    const pending = createEmbedBridgeAdapter({ timeoutMs: 5000 }).addToCart(request);
    vi.advanceTimersByTime(5000);

    await expect(pending).resolves.toEqual({ ok: false, message: expect.stringMatching(/in time/) });
    expect(host.listeners.size).toBe(0);
  });

  it('fails right away without a known host page', async () => {
    host.origin = null;
    await expect(createEmbedBridgeAdapter().addToCart(request)).resolves.toMatchObject({ ok: false });
    expect(host.listeners.size).toBe(0);
  });
});
