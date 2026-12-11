import { createRoute } from '@hono/zod-openapi';
import {
  createPersonHandler,
  deletePersonHandler,
  getPersonHandler,
  listPersonsHandler,
  updatePersonHandler,
} from '../controllers/person.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import {
  PersonListSchema,
  PersonResponseSchema,
  CreatePersonBodySchema,
  ListPersonsQuerySchema,
  UpdatePersonBodySchema,
} from '../validators/person.validator';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';

const base = { tags: ['People'], security: SESSION_SECURITY };

export const listPersonsRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'List people with what they owe you or you owe them',
  request: { query: ListPersonsQuerySchema },
  responses: { 200: jsonResponse(PersonListSchema, 'People and debt totals'), 401: ERROR_RESPONSES[401] },
});

export const createPersonRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Add a person',
  request: { body: jsonBody(CreatePersonBodySchema) },
  responses: {
    201: jsonResponse(PersonResponseSchema, 'Added person'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    409: ERROR_RESPONSES[409],
  },
});

export const getPersonRoute = createRoute({
  ...base,
  method: 'get',
  path: '/{id}',
  summary: 'Get one person with their balance',
  request: { params: IdParamSchema },
  responses: {
    200: jsonResponse(PersonResponseSchema, 'Person'),
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
  },
});

export const updatePersonRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Update or archive a person',
  request: { params: IdParamSchema, body: jsonBody(UpdatePersonBodySchema) },
  responses: {
    200: jsonResponse(PersonResponseSchema, 'Updated person'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const deletePersonRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete a person without transactions (others must be archived)',
  request: { params: IdParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const personRoutes = createRouter<AuthedEnv>();
personRoutes.use('*', requireAuth);
personRoutes
  .openapi(listPersonsRoute, listPersonsHandler)
  .openapi(createPersonRoute, createPersonHandler)
  .openapi(getPersonRoute, getPersonHandler)
  .openapi(updatePersonRoute, updatePersonHandler)
  .openapi(deletePersonRoute, deletePersonHandler);
