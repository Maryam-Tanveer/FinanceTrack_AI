import { createRoute, z } from '@hono/zod-openapi';
import {
  createTransactionHandler,
  deleteTransactionHandler,
  getTransactionHandler,
  listTransactionsHandler,
  restoreTransactionHandler,
  updateTransactionHandler,
} from '../controllers/transaction.controller';
import {
  exportTransactionsHandler,
  importTransactionsHandler,
} from '../controllers/transaction-io.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';
import {
  CreateTransactionBodySchema,
  ExportTransactionsQuerySchema,
  ImportResultSchema,
  ImportTransactionsBodySchema,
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

export const exportTransactionsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/export',
  summary: 'Download matching transactions as CSV (same filters as the list)',
  request: { query: ExportTransactionsQuerySchema },
  responses: {
    200: {
      content: { 'text/csv': { schema: z.string() } },
      description: 'CSV with a header row, UTF-8 with BOM',
    },
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    422: { ...ERROR_RESPONSES[422], description: 'Too many transactions; export a shorter range' },
  },
});

export const importTransactionsRoute = createRoute({
  ...base,
  method: 'post',
  path: '/import',
  summary: 'Import bank-statement rows into one account (dry run first to review)',
  request: { body: jsonBody(ImportTransactionsBodySchema) },
  responses: {
    200: jsonResponse(ImportResultSchema, 'Dry run: suggested categories and likely duplicates'),
    201: jsonResponse(ImportResultSchema, 'Rows saved'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const transactionRoutes = createRouter<AuthedEnv>();
transactionRoutes.use('*', requireAuth);
// Fixed paths first, so "/export" is not read as an id.
transactionRoutes
  .openapi(exportTransactionsRoute, exportTransactionsHandler)
  .openapi(importTransactionsRoute, importTransactionsHandler)
  .openapi(listTransactionsRoute, listTransactionsHandler)
  .openapi(createTransactionRoute, createTransactionHandler)
  .openapi(getTransactionRoute, getTransactionHandler)
  .openapi(updateTransactionRoute, updateTransactionHandler)
  .openapi(deleteTransactionRoute, deleteTransactionHandler)
  .openapi(restoreTransactionRoute, restoreTransactionHandler);
