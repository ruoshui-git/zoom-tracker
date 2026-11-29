import { describe, expect, it, vi } from 'vitest';
import { randomSuffix } from './random-id';

describe('randomSuffix', () => {
  it('returns lowercase base-36 strings of the requested length', () => {
    expect(randomSuffix()).toMatch(/^[0-9a-z]{6}$/);
    expect(randomSuffix(10)).toMatch(/^[0-9a-z]{10}$/);
  });

  it('uses the Web Crypto generator, not Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    const crypto = vi.spyOn(globalThis.crypto, 'getRandomValues');
    randomSuffix(8);
    expect(spy).not.toHaveBeenCalled();
    expect(crypto).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    crypto.mockRestore();
  });

  it('does not repeat across many calls', () => {
    const seen = new Set(Array.from({ length: 2000 }, () => randomSuffix(8)));
    expect(seen.size).toBe(2000);
  });
});
