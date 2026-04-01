import { describe, expect, it } from 'vitest';
import { toSerializableRecord } from './debug-log';

describe('toSerializableRecord', () => {
  it('serializes circular structures and functions safely', () => {
    const payload: Record<string, unknown> = {
      fn() {
        return 'ok';
      },
      createdAt: new Date('2026-03-31T19:40:00.000Z'),
    };
    payload.self = payload;

    expect(toSerializableRecord(payload)).toEqual({
      fn: '[Function fn]',
      createdAt: '2026-03-31T19:40:00.000Z',
      self: '[Circular]',
    });
  });
});
