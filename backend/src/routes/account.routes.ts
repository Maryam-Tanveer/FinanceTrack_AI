import { createRoute } from '@hono/zod-openapi';
import {
  createAccountHandler,
  deleteAccountHandler,
  getAccountHandler,
  listAccountsHandler,
  updateAccountHandler,
} from '../controllers/account.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import {
  AccountListSchema,
  AccountResponseSchema,
  CreateAccountBodySchema,
  ListAccountsQuerySchema,
  UpdateAccountBodySchema,
} from '../validators/account.validator';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';

const base = { tags: ['Accounts'], security: SESSION_SECURITY };

export const listAccountsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'List accounts with their current balances',
  request: { query: ListAccountsQuerySchema },
  responses: { 200: jsonResponse(AccountListSchema, 'Accounts and totals'), 401: ERROR_RESPONSES[401] },
});

export const createAccountRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Create an account',
  request: { body: jsonBody(CreateAccountBodySchema) },
  responses: {
    201: jsonResponse(AccountResponseSchema, 'Created account'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    409: ERROR_RESPONSES[409],
  },
});

export const getAccountRoute = createRoute({
  ...base,
  method: 'get',
  path: '/{id}',
  summary: 'Get one account with its balance',
  request: { params: IdParamSchema },
  responses: {
    200: jsonResponse(AccountResponseSchema, 'Account'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const updateAccountRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Update or archive an account',
  request: { params: IdParamSchema, body: jsonBody(UpdateAccountBodySchema) },
  responses: {
    200: jsonResponse(AccountResponseSchema, 'Updated account'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const deleteAccountRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete an unused account (accounts with history must be archived)',
  request: { params: IdParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const accountRoutes = createRouter<AuthedEnv>();
accountRoutes.use('*', requireAuth);
accountRoutes
  .openapi(listAccountsRoute, listAccountsHandler)
  .openapi(createAccountRoute, createAccountHandler)
  .openapi(getAccountRoute, getAccountHandler)
  .openapi(updateAccountRoute, updateAccountHandler)
  .openapi(deleteAccountRoute, deleteAccountHandler);
