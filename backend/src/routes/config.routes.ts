import { createRoute } from '@hono/zod-openapi';
import { getConfigHandler } from '../controllers/config.controller';
import { createRouter } from '../lib/openapi';
import type { AppEnv } from '../types/app.types';
import { jsonResponse } from '../validators/common.validator';
import { PublicConfigSchema } from '../validators/config.validator';

export const getConfigRoute = createRoute({
  tags: ['Config'],
  method: 'get',
  path: '/',
  summary: 'Public deployment settings for the web app (which sign-in options exist)',
  responses: { 200: jsonResponse(PublicConfigSchema, 'Public config') },
});

export const configRoutes = createRouter<AppEnv>().openapi(getConfigRoute, getConfigHandler);
