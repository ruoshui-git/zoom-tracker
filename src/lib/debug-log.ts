export type DebugLogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LoggerOptions = {
  defaultLevel?: DebugLogLevel;
  enableDebug?: boolean;
};

export type LogPayloadFactory = () => unknown;
export type LogPayload = unknown | LogPayloadFactory;

export const APP_DEBUG_ENABLED =
  import.meta.env.DEV ||
  import.meta.env.VITE_DEBUG_RECORDING === 'true' ||
  import.meta.env.VITE_DEBUG_REPLAY === 'true';

export function getAppLoggerOptions(
  options: LoggerOptions = {}
): LoggerOptions {
  return {
    defaultLevel: options.defaultLevel ?? 'warn',
    enableDebug: options.enableDebug ?? APP_DEBUG_ENABLED,
  };
}

type ConsoleLike = Pick<Console, 'debug' | 'info' | 'warn' | 'error'>;

const LEVEL_RANK: Record<DebugLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const LOG_METHODS: Record<DebugLogLevel, keyof ConsoleLike> = {
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
};

export function toSerializableRecord(
  value: unknown,
  seen = new WeakSet<object>()
): unknown {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'function') {
    return `[Function ${value.name || 'anonymous'}]`;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }

  if (Array.isArray(value)) {
    return value.map((entry) => toSerializableRecord(entry, seen));
  }

  if (typeof value === 'object') {
    if (seen.has(value)) {
      return '[Circular]';
    }

    seen.add(value);

    const serializedEntries = Object.entries(value as Record<string, unknown>).map(
      ([key, entry]) => [key, toSerializableRecord(entry, seen)]
    );

    seen.delete(value);
    return Object.fromEntries(serializedEntries);
  }

  return String(value);
}

export function createDebugLogger(
  category: string,
  options: LoggerOptions = {}
) {
  const defaultLevel = options.defaultLevel ?? 'info';
  const minimumLevel = options.enableDebug ? 'debug' : defaultLevel;

  function shouldEmit(level: DebugLogLevel) {
    return LEVEL_RANK[level] >= LEVEL_RANK[minimumLevel];
  }

  function resolvePayload(payload?: LogPayload) {
    if (typeof payload === 'function') {
      return (payload as LogPayloadFactory)();
    }
    return payload;
  }

  function emit(
    level: DebugLogLevel,
    message: string,
    ...payloads: LogPayload[]
  ) {
    if (!shouldEmit(level)) {
      return;
    }

    const prefix = `[${category}] ${message}`;
    const method = LOG_METHODS[level];

    if (payloads.length === 0) {
      console[method](prefix);
      return;
    }

    if (payloads.length === 1) {
      const nextPayload = resolvePayload(payloads[0]);
      if (nextPayload === undefined) {
        console[method](prefix);
        return;
      }

      console[method](prefix, toSerializableRecord(nextPayload));
      return;
    }

    const serializedPayloads = payloads.map((payload) =>
      toSerializableRecord(resolvePayload(payload))
    );

    console[method](prefix, ...serializedPayloads);
  }

  return {
    debug(message: string, ...payloads: LogPayload[]) {
      emit('debug', message, ...payloads);
    },
    info(message: string, ...payloads: LogPayload[]) {
      emit('info', message, ...payloads);
    },
    warn(message: string, ...payloads: LogPayload[]) {
      emit('warn', message, ...payloads);
    },
    error(message: string, ...payloads: LogPayload[]) {
      emit('error', message, ...payloads);
    },
  };
}

export function createAppDebugLogger(
  category: string,
  options: LoggerOptions = {}
) {
  return createDebugLogger(category, getAppLoggerOptions(options));
}
