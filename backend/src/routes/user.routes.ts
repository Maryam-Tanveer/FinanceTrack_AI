import { createRoute, z } from '@hono/zod-openapi';
import { exportDataHandler, getMeHandler, updateSettingsHandler } from '../controllers/user.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  MeResponseSchema,
  UpdateSettingsBodySchema,
  UserSettingsResponseSchema,
} from '../validators/user.validator';

const base = { tags: ['Me'], security: SESSION_SECURITY };

export const getMeRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'The signed-in user with their settings',
  responses: { 200: jsonResponse(MeResponseSchema, 'Current user'), 401: ERROR_RESPONSES[401] },
});

export const updateSettingsRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/settings',
  summary: 'Change settings: currency, timezone, appearance, onboarding state',
  request: { body: jsonBody(UpdateSettingsBodySchema) },
  responses: {
    200: jsonResponse(UserSettingsResponseSchema, 'Updated settings'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const exportDataRoute = createRoute({
  ...base,
  method: 'get',
  path: '/export',
  summary: 'Download everything the user has stored as one JSON file',
  responses: {
    200: {
      content: { 'application/json': { schema: z.looseObject({ format: z.literal('fintrack-backup') }) } },
      description:
        'Profile, settings, accounts, categories, transactions, budgets, goals, bills, reminders and people. Amounts are in paisa.',
    },
    401: ERROR_RESPONSES[401],
    422: { ...ERROR_RESPONSES[422], description: 'Too many transactions for one file' },
  },
});

export const userRoutes = createRouter<AuthedEnv>();
userRoutes.use(requireAuth);
userRoutes
  .openapi(getMeRoute, getMeHandler)
  .openapi(updateSettingsRoute, updateSettingsHandler)
  .openapi(exportDataRoute, exportDataHandler);
