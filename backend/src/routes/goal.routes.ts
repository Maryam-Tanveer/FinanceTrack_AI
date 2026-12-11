import { createRoute } from '@hono/zod-openapi';
import {
  contributeHandler,
  createGoalHandler,
  deleteGoalHandler,
  getGoalHandler,
  listGoalsHandler,
  updateGoalHandler,
} from '../controllers/goal.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  ContributionBodySchema,
  CreateGoalBodySchema,
  GoalListSchema,
  GoalResponseSchema,
  ListGoalsQuerySchema,
  UpdateGoalBodySchema,
} from '../validators/goal.validator';

const base = { tags: ['Savings goals'], security: SESSION_SECURITY };
const notFound = { 401: ERROR_RESPONSES[401], 404: ERROR_RESPONSES[404] };

export const listGoalsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'Savings goals with progress',
  request: { query: ListGoalsQuerySchema },
  responses: { 200: jsonResponse(GoalListSchema, 'Goals'), 401: ERROR_RESPONSES[401] },
});

export const createGoalRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Create a savings goal',
  request: { body: jsonBody(CreateGoalBodySchema) },
  responses: {
    201: jsonResponse(GoalResponseSchema, 'Created goal'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    409: ERROR_RESPONSES[409],
  },
});

export const getGoalRoute = createRoute({
  ...base,
  method: 'get',
  path: '/{id}',
  summary: 'One savings goal',
  request: { params: IdParamSchema },
  responses: { 200: jsonResponse(GoalResponseSchema, 'Goal'), ...notFound },
});

export const updateGoalRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Update or archive a savings goal',
  request: { params: IdParamSchema, body: jsonBody(UpdateGoalBodySchema) },
  responses: {
    200: jsonResponse(GoalResponseSchema, 'Updated goal'),
    400: ERROR_RESPONSES[400],
    409: ERROR_RESPONSES[409],
    ...notFound,
  },
});

export const contributeRoute = createRoute({
  ...base,
  method: 'post',
  path: '/{id}/contributions',
  summary: 'Add money to a goal (negative to withdraw)',
  request: { params: IdParamSchema, body: jsonBody(ContributionBodySchema) },
  responses: {
    200: jsonResponse(GoalResponseSchema, 'Goal after the contribution'),
    400: ERROR_RESPONSES[400],
    409: ERROR_RESPONSES[409],
    ...notFound,
  },
});

export const deleteGoalRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a savings goal',
  request: { params: IdParamSchema },
  responses: { 204: { description: 'Deleted' }, ...notFound },
});

export const goalRoutes = createRouter<AuthedEnv>();
goalRoutes.use('*', requireAuth);
goalRoutes
  .openapi(listGoalsRoute, listGoalsHandler)
  .openapi(createGoalRoute, createGoalHandler)
  .openapi(getGoalRoute, getGoalHandler)
  .openapi(updateGoalRoute, updateGoalHandler)
  .openapi(contributeRoute, contributeHandler)
  .openapi(deleteGoalRoute, deleteGoalHandler);
