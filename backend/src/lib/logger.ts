type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type LogContext = Record<string, unknown>;

const serializeError = (error: unknown): LogContext =>
  error instanceof Error
    ? { errorName: error.name, errorMessage: error.message, stack: error.stack }
    : { error };

/** Structured JSON logs: readable in Cloudflare and Vercel log viewers alike. */
const write = (level: LogLevel, message: string, context: LogContext = {}): void => {
  const entry = JSON.stringify({ level, message, time: new Date().toISOString(), ...context });
  if (level === 'error') console.error(entry);
  else if (level === 'warn') console.warn(entry);
  else console.log(entry);
};

export const logger = {
  debug: (message: string, context?: LogContext) => write('debug', message, context),
  info: (message: string, context?: LogContext) => write('info', message, context),
  warn: (message: string, context?: LogContext) => write('warn', message, context),
  error: (message: string, error?: unknown, context?: LogContext) =>
    write('error', message, { ...context, ...serializeError(error) }),
};
