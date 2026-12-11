import { createRoute } from '@hono/zod-openapi';
import {
  createBudgetHandler,
  deleteBudgetHandler,
  getBudgetHandler,
  listBudgetsHandler,
  updateBudgetHandler,
} from '../controllers/budget.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import {
  BudgetListSchema,
  BudgetResponseSchema,
  CreateBudgetBodySchema,
  ListBudgetsQuerySchema,
  UpdateBudgetBodySchema,
} from '../validators/budget.validator';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';

const base = { tags: ['Budgets'], security: SESSION_SECURITY };

export const listBudgetsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: "Monthly budgets with this month's spending",
  request: { query: ListBudgetsQuerySchema },
  responses: {
    200: jsonResponse(BudgetListSchema, 'Budgets and totals'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const createBudgetRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Set a monthly budget for an expense category',
  request: { body: jsonBody(CreateBudgetBodySchema) },
  responses: {
    201: jsonResponse(BudgetResponseSchema, 'Created budget'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    409: ERROR_RESPONSES[409],
  },
});

export const getBudgetRoute = createRoute({
  ...base,
  method: 'get',
  path: '/{id}',
  summary: "One budget with this month's spending",
  request: { params: IdParamSchema },
  responses: {
    200: jsonResponse(BudgetResponseSchema, 'Budget'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const updateBudgetRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Change a budget',
  request: { params: IdParamSchema, body: jsonBody(UpdateBudgetBodySchema) },
  responses: {
    200: jsonResponse(BudgetResponseSchema, 'Updated budget'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const deleteBudgetRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Remove a budget',
  request: { params: IdParamSchema },
  responses: { 204: { description: 'Deleted' }, 401: ERROR_RESPONSES[401], 404: ERROR_RESPONSES[404] },
});

export const budgetRoutes = createRouter<AuthedEnv>();
budgetRoutes.use('*', requireAuth);
budgetRoutes
  .openapi(listBudgetsRoute, listBudgetsHandler)
  .openapi(createBudgetRoute, createBudgetHandler)
  .openapi(getBudgetRoute, getBudgetHandler)
  .openapi(updateBudgetRoute, updateBudgetHandler)
  .openapi(deleteBudgetRoute, deleteBudgetHandler);
