import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { AppError } from '../errors/app.error';
import { logger } from '../lib/logger';
import type { AppEnv } from '../types/app.types';

/**
 * Known Prisma errors that reach this point are client problems (duplicates, missing rows,
 * rows still in use), usually caused by a race between two requests. Matched by code so
 * this file stays independent of Prisma's classes.
 */
const PRISMA_ERRORS: Record<string, { status: 404 | 409; code: string; message: string }> = {
  P2002: { status: 409, code: 'CONFLICT', message: 'This already exists.' },
  P2003: { status: 409, code: 'CONFLICT', message: 'This is still used by other records.' },
  P2025: { status: 404, code: 'NOT_FOUND', message: 'Not found.' },
};

const toPrismaHttpError = (err: unknown) => {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
  const known = PRISMA_ERRORS[code];
  return known ? { status: known.status, body: { code: known.code, message: known.message } } : null;
};

/** Single place where every thrown error becomes the standard `{ error: { code, message } }` response. */
export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof AppError) {
    if (err.status >= 500) logger.error(err.message, err, { code: err.code, path: c.req.path });
    return c.json(
      { error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } },
      err.status,
    );
  }

  const prismaError = toPrismaHttpError(err);
  if (prismaError) {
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
