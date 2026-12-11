import { Hono } from 'hono';
import { corsMiddleware } from './middlewares/cors.middleware';
import { errorHandler, normalizeThrown, notFoundHandler } from './middlewares/error.middleware';
import { apiRoutes } from './routes';
import type { AppEnv } from './types/app.types';

/**
 * Platform-independent application. Entry points (`index.ts` for Cloudflare Workers,
 * `server.ts` for Node/Vercel) only adapt it to their runtime.
 *
 * The legacy single-user routes (src/legacy) are no longer mounted: they target the old
 * database schema. Their features are rebuilt on the new schema during Phase 1.
 */
export const createApp = () => {
  const app = new Hono<AppEnv>();

  app.use('*', normalizeThrown);
  app.use('/api/*', corsMiddleware);
  app.route('/api', apiRoutes);

  app.notFound(notFoundHandler);
  app.onError(errorHandler);
  return app;
};

export const app = createApp();
