import { Hono } from 'hono';
import { legacyApp } from './legacy/legacy.app';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import { apiRoutes } from './routes';
import type { AppEnv } from './types/app.types';

/**
 * Platform-independent application. Entry points (`index.ts` for Cloudflare Workers,
 * `server.ts` for Node/Vercel) only adapt it to their runtime.
 */
export const createApp = () => {
  const app = new Hono<AppEnv>();

  app.route('/api', apiRoutes);

  // LEGACY: original single-user routes, removed step by step during Phase 1.
  app.route('/', legacyApp);

  app.notFound(notFoundHandler);
  app.onError(errorHandler);
  return app;
};

export const app = createApp();
