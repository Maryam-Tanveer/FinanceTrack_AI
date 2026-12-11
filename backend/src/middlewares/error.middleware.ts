import type { ErrorHandler, MiddlewareHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { AppError, DatabaseUnavailableError } from '../errors/app.error';
import { logger } from '../lib/logger';
import type { AppEnv } from '../types/app.types';

/**
 * Known Prisma errors that reach this point are client problems (duplicates, missing rows,
 * rows still in use), usually caused by a race between two requests. Matched by code so
 * this file stays independent of Prisma's classes.
 */
const PRISMA_ERRORS: Record<string, { status: 404 | 409 | 503; code: string; message: string }> = {
  P1001: { status: 503, code: 'DATABASE_UNAVAILABLE', message: 'The database is temporarily unavailable.' },
  P1002: { status: 503, code: 'DATABASE_UNAVAILABLE', message: 'The database is temporarily unavailable.' },
  P1017: { status: 503, code: 'DATABASE_UNAVAILABLE', message: 'The database is temporarily unavailable.' },
  P2002: { status: 409, code: 'CONFLICT', message: 'This already exists.' },
  P2003: { status: 409, code: 'CONFLICT', message: 'This is still used by other records.' },
  P2025: { status: 404, code: 'NOT_FOUND', message: 'Not found.' },
};

const toPrismaHttpError = (err: unknown) => {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
  const known = PRISMA_ERRORS[code];
  return known ? { status: known.status, body: { code: known.code, message: known.message } } : null;
};

/** A failed WebSocket connection to the database rejects with an `ErrorEvent`, not an Error. */
const isSocketErrorEvent = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && 'type' in value && value.type === 'error';

/** A lost database connection, as thrown by the driver or Prisma. */
const isDatabaseUnavailable = (value: unknown): boolean =>
  isSocketErrorEvent(value) || toPrismaHttpError(value)?.status === 503;

/**
 * Hono hands only `Error` instances to `onError`; anything else escapes as an empty, unlogged 500.
 * This turns other thrown values into errors (the Neon driver's socket `ErrorEvent` becomes a 503)
 * so they get the standard response and a log line. Registered first, before every other middleware.
 */
export const normalizeThrown: MiddlewareHandler<AppEnv> = async (_c, next) => {
  try {
    await next();
  } catch (thrown) {
    if (thrown instanceof Error) throw thrown;
    if (isSocketErrorEvent(thrown)) throw new DatabaseUnavailableError(thrown);
    throw new Error('A non-error value was thrown.', { cause: thrown });
  }
};

/** Single place where every thrown error becomes the standard `{ error: { code, message } }` response. */
export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  // Libraries such as Better Auth wrap a lost database connection in their own error (as `cause`).
  if (!(err instanceof AppError) && isDatabaseUnavailable(err.cause)) {
    return errorHandler(new DatabaseUnavailableError(err.cause), c);
  }
  if (err instanceof AppError) {
    if (err.status >= 500) logger.error(err.message, err, { code: err.code, path: c.req.path });
    return c.json(
      { error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } },
      err.status,
    );
  }

  const prismaError = toPrismaHttpError(err);
  if (prismaError) {
    if (prismaError.status >= 500) logger.error('Database unavailable', err, { path: c.req.path });
    return c.json({ error: prismaError.body }, prismaError.status);
  }

  if (err instanceof HTTPException) {
    return c.json({ error: { code: 'HTTP_ERROR', message: err.message } }, err.status);
  }

  logger.error('Unhandled error', err, { method: c.req.method, path: c.req.path });
  return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } }, 500);
};

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) =>
  c.json({ error: { code: 'NOT_FOUND', message: `Route ${c.req.method} ${c.req.path} not found.` } }, 404);
