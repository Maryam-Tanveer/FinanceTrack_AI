import { createRoute } from '@hono/zod-openapi';
import {
  createTransactionHandler,
  deleteTransactionHandler,
  getTransactionHandler,
  listTransactionsHandler,
  restoreTransactionHandler,
  updateTransactionHandler,
} from '../controllers/transaction.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  CreateTransactionBodySchema,
  ListTransactionsQuerySchema,
  TransactionPageSchema,
  TransactionResponseSchema,
  UpdateTransactionBodySchema,
} from '../validators/transaction.validator';

const base = { tags: ['Transactions'], security: SESSION_SECURITY };

export const listTransactionsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'List transactions, newest first, with filters and cursor pagination',
  request: { query: ListTransactionsQuerySchema },
  responses: {
    200: jsonResponse(TransactionPageSchema, 'A page of transactions'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const createTransactionRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Record a transaction',
  request: { body: jsonBody(CreateTransactionBodySchema) },
  responses: {
    201: jsonResponse(TransactionResponseSchema, 'Created transaction'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const getTransactionRoute = createRoute({
  ...base,
  method: 'get',
  path: '/{id}',
  summary: 'Get one transaction',
  request: { params: IdParamSchema },
  responses: {
    200: jsonResponse(TransactionResponseSchema, 'Transaction'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const updateTransactionRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Edit a transaction',
  request: { params: IdParamSchema, body: jsonBody(UpdateTransactionBodySchema) },
  responses: {
    200: jsonResponse(TransactionResponseSchema, 'Updated transaction'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const deleteTransactionRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a transaction (can be undone with restore)',
  request: { params: IdParamSchema },
  responses: {
    200: jsonResponse(TransactionResponseSchema, 'Deleted transaction'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const restoreTransactionRoute = createRoute({
  ...base,
  method: 'post',
  path: '/{id}/restore',
  summary: 'Undo a delete',
  request: { params: IdParamSchema },
  responses: {
    200: jsonResponse(TransactionResponseSchema, 'Restored transaction'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const transactionRoutes = createRouter<AuthedEnv>();
transactionRoutes.use('*', requireAuth);
transactionRoutes
  .openapi(listTransactionsRoute, listTransactionsHandler)
  .openapi(createTransactionRoute, createTransactionHandler)
  .openapi(getTransactionRoute, getTransactionHandler)
  .openapi(updateTransactionRoute, updateTransactionHandler)
  .openapi(deleteTransactionRoute, deleteTransactionHandler)
  .openapi(restoreTransactionRoute, restoreTransactionHandler);
