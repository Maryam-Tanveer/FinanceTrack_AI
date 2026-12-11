import { createRoute } from '@hono/zod-openapi';
import {
  createBillHandler,
  deleteBillHandler,
  getBillHandler,
  listBillsHandler,
  payBillHandler,
  updateBillHandler,
} from '../controllers/bill.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import {
  BillListSchema,
  BillResponseSchema,
  CreateBillBodySchema,
  ListBillsQuerySchema,
  PayBillBodySchema,
  PayBillResponseSchema,
  UpdateBillBodySchema,
} from '../validators/bill.validator';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';

const base = { tags: ['Recurring bills'], security: SESSION_SECURITY };
const notFound = { 401: ERROR_RESPONSES[401], 404: ERROR_RESPONSES[404] };

export const listBillsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'Recurring bills, soonest due first',
  request: { query: ListBillsQuerySchema },
  responses: { 200: jsonResponse(BillListSchema, 'Bills and totals'), 401: ERROR_RESPONSES[401] },
});

export const createBillRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Add a recurring bill',
  request: { body: jsonBody(CreateBillBodySchema) },
  responses: {
    201: jsonResponse(BillResponseSchema, 'Created bill'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
  },
});

export const getBillRoute = createRoute({
  ...base,
  method: 'get',
  path: '/{id}',
  summary: 'One recurring bill',
  request: { params: IdParamSchema },
  responses: { 200: jsonResponse(BillResponseSchema, 'Bill'), ...notFound },
});

export const updateBillRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Update, pause or resume a bill',
  request: { params: IdParamSchema, body: jsonBody(UpdateBillBodySchema) },
  responses: {
    200: jsonResponse(BillResponseSchema, 'Updated bill'),
    400: ERROR_RESPONSES[400],
    ...notFound,
  },
});

export const payBillRoute = createRoute({
  ...base,
  method: 'post',
  path: '/{id}/pay',
  summary: 'Record a payment: logs the expense and moves the due date to the next period',
  request: { params: IdParamSchema, body: jsonBody(PayBillBodySchema) },
  responses: {
    201: jsonResponse(PayBillResponseSchema, 'The logged expense and the updated bill'),
    400: ERROR_RESPONSES[400],
    409: ERROR_RESPONSES[409],
    ...notFound,
  },
});

export const deleteBillRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a bill (logged payments are kept)',
  request: { params: IdParamSchema },
  responses: { 204: { description: 'Deleted' }, ...notFound },
});

export const billRoutes = createRouter<AuthedEnv>();
billRoutes.use('*', requireAuth);
billRoutes
  .openapi(listBillsRoute, listBillsHandler)
  .openapi(createBillRoute, createBillHandler)
  .openapi(getBillRoute, getBillHandler)
  .openapi(updateBillRoute, updateBillHandler)
  .openapi(payBillRoute, payBillHandler)
  .openapi(deleteBillRoute, deleteBillHandler);
