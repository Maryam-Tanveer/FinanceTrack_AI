import type { RouteHandler } from '@hono/zod-openapi';
import { aiDailyLimit } from '../config/env.config';
import type { askRoute, getInsightsRoute } from '../routes/insight.routes';
import { askAboutMoney, getInsights } from '../services/insight.service';
import type { AuthedEnv } from '../types/app.types';

export const getInsightsHandler: RouteHandler<typeof getInsightsRoute, AuthedEnv> = async (c) => {
  const insights = await getInsights(c.get('db'), c.get('user').id);
  return c.json({ data: insights }, 200);
};

export const askHandler: RouteHandler<typeof askRoute, AuthedEnv> = async (c) => {
  const result = await askAboutMoney(
    c.get('db'),
    c.get('user').id,
    { ai: c.env.AI, dailyLimit: aiDailyLimit(c.env) },
    c.req.valid('json'),
  );
  return c.json({ data: result }, 200);
};
