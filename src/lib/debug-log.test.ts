import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebugLogger, toSerializableRecord } from './debug-log';

describe('createDebugLogger', () => {
  const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});

  afterEach(() => {
    debugSpy.mockClear();
  });

  it('does not emit debug logs when default level is info', () => {
    const log = createDebugLogger('test-category', {
      defaultLevel: 'info',
      enableDebug: false,
    });

    log.debug('hidden-debug');
    expect(debugSpy).not.toHaveBeenCalled();
  });

  it('only evaluates lazy payload when log level is emitted', () => {
    const payloadFactory = vi.fn(() => ({ computed: true }));
    const log = createDebugLogger('test-category', {
      defaultLevel: 'info',
      enableDebug: false,
    });

    log.debug('hidden-debug', payloadFactory);
    expect(payloadFactory).not.toHaveBeenCalled();
  });
});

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

  it('serializes Error objects with useful fields', () => {
    const payload = {
      error: new Error('boom'),
    };

    const serializable = toSerializableRecord(payload) as {
      error: { name: string; message: string; stack?: string };
    };

    expect(serializable.error.name).toBe('Error');
    expect(serializable.error.message).toBe('boom');
    expect(typeof serializable.error.stack).toBe('string');
  });
});
