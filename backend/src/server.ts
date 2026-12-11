/**
 * Node.js entry point (local Node runs and Node hosts such as Vercel).
 * Bindings are built from `process.env`; Workers AI is reached over the Cloudflare REST API.
 */
import { serve } from '@hono/node-server';
import { app } from './app';
import { createNodeBindings } from './config/env.config';
import { logger } from './lib/logger';

const bindings = createNodeBindings(process.env);
const port = Number(process.env.PORT ?? 8787);

serve({ fetch: (request) => app.fetch(request, bindings), port }, (info) => {
  logger.info('Backend listening', {
    url: `http://localhost:${info.port}`,
    aiConfigured: Boolean(bindings.AI),
  });
});
