import { createRoute } from '@hono/zod-openapi';
import { parseHandler } from '../controllers/ai.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ParseBodySchema, ParseResponseSchema } from '../validators/ai.validator';
import { ERROR_RESPONSES, jsonBody, jsonResponse } from '../validators/common.validator';

export const parseRoute = createRoute({
  tags: ['AI'],
  security: SESSION_SECURITY,
  method: 'post',
  path: '/parse',
  summary: 'Read transactions from a message (English or Roman Urdu) and return drafts to confirm',
  description:
    'Nothing is saved. Confirmed drafts are created with POST /transactions. Uses Workers AI when available, otherwise a rules parser.',
  request: { body: jsonBody(ParseBodySchema) },
  responses: {
    200: jsonResponse(ParseResponseSchema, 'Drafts, one per transaction in the message'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const aiRoutes = createRouter<AuthedEnv>();
aiRoutes.use('*', requireAuth);
aiRoutes.openapi(parseRoute, parseHandler);
