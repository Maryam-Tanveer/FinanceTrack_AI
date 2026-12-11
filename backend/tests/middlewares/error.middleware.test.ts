import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../../src/errors/app.error';
import { errorHandler, normalizeThrown } from '../../src/middlewares/error.middleware';
import type { AppEnv } from '../../src/types/app.types';

const appThrowing = (thrown: unknown) => {
  const app = new Hono<AppEnv>();
  app.use('*', normalizeThrown);
  app.get('/', () => {
    throw thrown;
  });
  app.onError(errorHandler);
  return app;
};

const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string } }).error;

describe('error handling', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns the standard shape for app errors', async () => {
    const response = await appThrowing(new ConflictError('Taken.')).request('/');
    expect(response.status).toBe(409);
    expect(await errorOf(response)).toEqual({ code: 'CONFLICT', message: 'Taken.' });
  });

  it('turns a database socket ErrorEvent into a logged 503', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await appThrowing({ type: 'error', defaultPrevented: false }).request('/');
    expect(response.status).toBe(503);
    expect((await errorOf(response)).code).toBe('DATABASE_UNAVAILABLE');
    expect(log).toHaveBeenCalledOnce();
  });

  it('maps Prisma connection errors to 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const prismaError = Object.assign(new Error("Can't reach database server"), { code: 'P1001' });
    const response = await appThrowing(prismaError).request('/');
    expect(response.status).toBe(503);
  });

  it('finds a lost database connection wrapped by another library', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const wrapped = new Error('Failed to get session', { cause: { type: 'error' } });
    const response = await appThrowing(wrapped).request('/');
    expect(response.status).toBe(503);
    expect((await errorOf(response)).code).toBe('DATABASE_UNAVAILABLE');
  });

  it('turns other non-Error values into a logged 500 with a body', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await appThrowing('boom').request('/');
    expect(response.status).toBe(500);
    expect((await errorOf(response)).code).toBe('INTERNAL_ERROR');
    expect(log).toHaveBeenCalledOnce();
  });
});
