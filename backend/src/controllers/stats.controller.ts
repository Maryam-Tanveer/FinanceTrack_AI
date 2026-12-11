import type { RouteHandler } from '@hono/zod-openapi';
import { presentSummary, presentTrend } from '../presenters/stats.presenter';
import type { summaryRoute, trendRoute } from '../routes/stats.routes';
import { getCashflowSummary, getCashflowTrend } from '../services/stats.service';
import type { AuthedEnv } from '../types/app.types';

export const summaryHandler: RouteHandler<typeof summaryRoute, AuthedEnv> = async (c) => {
  const summary = await getCashflowSummary(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: presentSummary(summary) }, 200);
};

export const trendHandler: RouteHandler<typeof trendRoute, AuthedEnv> = async (c) => {
  const trend = await getCashflowTrend(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: presentTrend(trend) }, 200);
};
