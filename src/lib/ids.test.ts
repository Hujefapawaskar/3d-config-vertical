import { describe, expect, it } from 'vitest';
import { createId } from '@/lib/ids';

describe('createId', () => {
  it('creates short, URL-safe ids with a self-describing prefix', () => {
    const id = createId('lyr');
    expect(id).toMatch(/^lyr_[0-9a-z]{8}$/);
    expect(encodeURIComponent(id)).toBe(id);
  });

  it('does not repeat itself', () => {
    const ids = new Set(Array.from({ length: 2000 }, () => createId('cfg')));
    expect(ids.size).toBe(2000);
  });
});
