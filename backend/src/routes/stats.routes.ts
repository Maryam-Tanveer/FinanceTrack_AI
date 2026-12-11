import { createRoute } from '@hono/zod-openapi';
import { summaryHandler, trendHandler } from '../controllers/stats.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, jsonResponse } from '../validators/common.validator';
import {
  SummaryQuerySchema,
  SummaryResponseSchema,
  TrendQuerySchema,
  TrendResponseSchema,
} from '../validators/stats.validator';

const base = { tags: ['Stats'], security: SESSION_SECURITY };

export const summaryRoute = createRoute({
  ...base,
  method: 'get',
  path: '/summary',
  summary: "Income, spending and categories for a day, week, month or year in the user's timezone",
  request: { query: SummaryQuerySchema },
  responses: {
    200: jsonResponse(SummaryResponseSchema, 'Summary with the previous period for comparison'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const trendRoute = createRoute({
  ...base,
  method: 'get',
  path: '/trend',
  summary: 'Income and spending per day, week, month or year, for charts',
  request: { query: TrendQuerySchema },
  responses: {
    200: jsonResponse(TrendResponseSchema, 'Buckets, oldest first'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const statsRoutes = createRouter<AuthedEnv>();
statsRoutes.use('*', requireAuth);
statsRoutes.openapi(summaryRoute, summaryHandler).openapi(trendRoute, trendHandler);
