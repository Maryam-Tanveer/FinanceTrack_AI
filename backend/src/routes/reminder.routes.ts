import { createRoute } from '@hono/zod-openapi';
import {
  createReminderHandler,
  deleteReminderHandler,
  listRemindersHandler,
  updateReminderHandler,
} from '../controllers/reminder.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  CreateReminderBodySchema,
  ListRemindersQuerySchema,
  ReminderListSchema,
  ReminderResponseSchema,
  UpdateReminderBodySchema,
} from '../validators/reminder.validator';

const base = { tags: ['Reminders'], security: SESSION_SECURITY };

export const listRemindersRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'Pending reminders, soonest first',
  request: { query: ListRemindersQuerySchema },
  responses: { 200: jsonResponse(ReminderListSchema, 'Reminders'), 401: ERROR_RESPONSES[401] },
});

export const createReminderRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Create a reminder',
  request: { body: jsonBody(CreateReminderBodySchema) },
  responses: {
    201: jsonResponse(ReminderResponseSchema, 'Created reminder'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const updateReminderRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Change a reminder (a new time makes it pending again)',
  request: { params: IdParamSchema, body: jsonBody(UpdateReminderBodySchema) },
  responses: {
    200: jsonResponse(ReminderResponseSchema, 'Updated reminder'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const deleteReminderRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a reminder',
  request: { params: IdParamSchema },
  responses: { 204: { description: 'Deleted' }, 401: ERROR_RESPONSES[401], 404: ERROR_RESPONSES[404] },
});

export const reminderRoutes = createRouter<AuthedEnv>();
reminderRoutes.use('*', requireAuth);
reminderRoutes
  .openapi(listRemindersRoute, listRemindersHandler)
  .openapi(createReminderRoute, createReminderHandler)
  .openapi(updateReminderRoute, updateReminderHandler)
  .openapi(deleteReminderRoute, deleteReminderHandler);
