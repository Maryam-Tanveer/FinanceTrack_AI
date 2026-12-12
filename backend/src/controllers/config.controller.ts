import type { RouteHandler } from '@hono/zod-openapi';
import type { getConfigRoute } from '../routes/config.routes';
import { getPublicConfig } from '../services/config.service';
import type { AppEnv } from '../types/app.types';

export const getConfigHandler: RouteHandler<typeof getConfigRoute, AppEnv> = (c) =>
  c.json(getPublicConfig(c.env), 200);
