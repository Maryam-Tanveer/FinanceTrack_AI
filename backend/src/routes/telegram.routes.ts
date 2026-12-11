import { createRoute } from '@hono/zod-openapi';
import {
  createTelegramLinkHandler,
  deleteTelegramLinkHandler,
  getTelegramLinkHandler,
  telegramWebhookHandler,
} from '../controllers/telegram.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, jsonResponse } from '../validators/common.validator';
import { TelegramLinkCodeResponseSchema, TelegramLinkResponseSchema } from '../validators/telegram.validator';

const base = { tags: ['Telegram'], security: SESSION_SECURITY };

export const getTelegramLinkRoute = createRoute({
  ...base,
  method: 'get',
  path: '/link',
  summary: 'Whether Telegram is available and linked',
  responses: { 200: jsonResponse(TelegramLinkResponseSchema, 'Link status'), 401: ERROR_RESPONSES[401] },
});

export const createTelegramLinkRoute = createRoute({
  ...base,
  method: 'post',
  path: '/link',
  summary: 'Get a one-time link that connects a Telegram account (valid 10 minutes)',
  responses: {
    201: jsonResponse(TelegramLinkCodeResponseSchema, 'Link to open in Telegram'),
    401: ERROR_RESPONSES[401],
    503: ERROR_RESPONSES[503],
  },
});

export const deleteTelegramLinkRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/link',
  summary: 'Disconnect Telegram',
  responses: { 204: { description: 'Disconnected' }, 401: ERROR_RESPONSES[401] },
});

export const telegramRoutes = createRouter<AuthedEnv>();
// Called by Telegram itself, authenticated by the webhook secret, so it is outside requireAuth.
telegramRoutes.post('/webhook', telegramWebhookHandler);
telegramRoutes.use('/link', requireAuth);
telegramRoutes
  .openapi(getTelegramLinkRoute, getTelegramLinkHandler)
  .openapi(createTelegramLinkRoute, createTelegramLinkHandler)
  .openapi(deleteTelegramLinkRoute, deleteTelegramLinkHandler);
