import { createMiddleware } from 'hono/factory';
import { UnauthorizedError } from '../errors/app.error';
import type { AuthedEnv } from '../types/app.types';

/** Rejects the request with 401 unless a user is signed in. */
export const requireAuth = createMiddleware<AuthedEnv>(async (c, next) => {
  if (!c.get('user') || !c.get('session')) throw new UnauthorizedError();
  await next();
});
