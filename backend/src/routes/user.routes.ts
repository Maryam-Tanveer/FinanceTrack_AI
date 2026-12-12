import { createRoute } from '@hono/zod-openapi';
import { getMeHandler, updateSettingsHandler } from '../controllers/user.controller';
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

export const userRoutes = createRouter<AuthedEnv>();
userRoutes.use(requireAuth);
userRoutes.openapi(getMeRoute, getMeHandler).openapi(updateSettingsRoute, updateSettingsHandler);
