import { createRoute } from '@hono/zod-openapi';
import { askHandler, getInsightsHandler } from '../controllers/insight.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, jsonBody, jsonResponse } from '../validators/common.validator';
import { AskBodySchema, AskResponseSchema, InsightsSchema } from '../validators/insight.validator';

const insights = { tags: ['Insights'], security: SESSION_SECURITY };

export const getInsightsRoute = createRoute({
  ...insights,
  method: 'get',
  path: '/',
  summary: 'Financial health score, runway and a 30-day balance forecast',
  responses: {
    200: jsonResponse(InsightsSchema, 'Insights'),
    401: ERROR_RESPONSES[401],
  },
});

export const askRoute = createRoute({
  ...insights,
  method: 'post',
  path: '/ask',
  summary: 'Ask a question about your own money (Workers AI; counts toward the daily AI allowance)',
  request: { body: jsonBody(AskBodySchema) },
  responses: {
    200: jsonResponse(AskResponseSchema, 'Answer'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    429: ERROR_RESPONSES[429],
    502: ERROR_RESPONSES[502],
    503: ERROR_RESPONSES[503],
  },
});

export const insightRoutes = createRouter<AuthedEnv>();
insightRoutes.use('*', requireAuth);
insightRoutes.openapi(getInsightsRoute, getInsightsHandler).openapi(askRoute, askHandler);
