import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { AppError } from '../errors/app.error';
import { logger } from '../lib/logger';
import type { AppEnv } from '../types/app.types';

/** Single place where every thrown error becomes the standard `{ error: { code, message } }` response. */
export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof AppError) {
    if (err.status >= 500) logger.error(err.message, err, { code: err.code, path: c.req.path });
    return c.json({ error: { code: err.code, message: err.message } }, err.status);
  }

  if (err instanceof HTTPException) {
    return c.json({ error: { code: 'HTTP_ERROR', message: err.message } }, err.status);
  }

  logger.error('Unhandled error', err, { method: c.req.method, path: c.req.path });
  return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } }, 500);
};

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) =>
  c.json({ error: { code: 'NOT_FOUND', message: `Route ${c.req.method} ${c.req.path} not found.` } }, 404);
