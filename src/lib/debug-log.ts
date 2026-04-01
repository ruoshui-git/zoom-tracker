export type DebugLogLevel = 'debug' | 'info' | 'warn' | 'error';

type LoggerOptions = {
  defaultLevel?: DebugLogLevel;
  enableDebug?: boolean;
};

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

  function emit(level: DebugLogLevel, message: string, payload?: unknown) {
    if (!shouldEmit(level)) {
      return;
    }

    const prefix = `[${category}] ${message}`;
    const method = LOG_METHODS[level];
    if (payload === undefined) {
      console[method](prefix);
      return;
    }

    console[method](prefix, toSerializableRecord(payload));
  }

  return {
    debug(message: string, payload?: unknown) {
      emit('debug', message, payload);
    },
    info(message: string, payload?: unknown) {
      emit('info', message, payload);
    },
    warn(message: string, payload?: unknown) {
      emit('warn', message, payload);
    },
    error(message: string, payload?: unknown) {
      emit('error', message, payload);
    },
  };
}
