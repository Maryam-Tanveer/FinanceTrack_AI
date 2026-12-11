import { createRoute } from '@hono/zod-openapi';
import {
  createCategoryHandler,
  deleteCategoryHandler,
  listCategoriesHandler,
  updateCategoryHandler,
} from '../controllers/category.controller';
import { createRouter, SESSION_SECURITY } from '../lib/openapi';
import { requireAuth } from '../middlewares/auth.middleware';
import type { AuthedEnv } from '../types/app.types';
import {
  CategoryListSchema,
  CategoryResponseSchema,
  CreateCategoryBodySchema,
  ListCategoriesQuerySchema,
  UpdateCategoryBodySchema,
} from '../validators/category.validator';
import { ERROR_RESPONSES, IdParamSchema, jsonBody, jsonResponse } from '../validators/common.validator';

const base = { tags: ['Categories'], security: SESSION_SECURITY };

export const listCategoriesRoute = createRoute({
  ...base,
  method: 'get',
  path: '/',
  summary: 'List categories',
  request: { query: ListCategoriesQuerySchema },
  responses: { 200: jsonResponse(CategoryListSchema, 'Categories'), 401: ERROR_RESPONSES[401] },
});

export const createCategoryRoute = createRoute({
  ...base,
  method: 'post',
  path: '/',
  summary: 'Create a category',
  request: { body: jsonBody(CreateCategoryBodySchema) },
  responses: {
    201: jsonResponse(CategoryResponseSchema, 'Created category'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    409: ERROR_RESPONSES[409],
  },
});

export const updateCategoryRoute = createRoute({
  ...base,
  method: 'patch',
  path: '/{id}',
  summary: 'Rename, reorder or archive a category',
  request: { params: IdParamSchema, body: jsonBody(UpdateCategoryBodySchema) },
  responses: {
    200: jsonResponse(CategoryResponseSchema, 'Updated category'),
    400: ERROR_RESPONSES[400],
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const deleteCategoryRoute = createRoute({
  ...base,
  method: 'delete',
  path: '/{id}',
  summary: 'Delete an unused category (used ones must be archived)',
  request: { params: IdParamSchema },
  responses: {
    204: { description: 'Deleted' },
    401: ERROR_RESPONSES[401],
    404: ERROR_RESPONSES[404],
    409: ERROR_RESPONSES[409],
  },
});

export const categoryRoutes = createRouter<AuthedEnv>();
categoryRoutes.use('*', requireAuth);
categoryRoutes
  .openapi(listCategoriesRoute, listCategoriesHandler)
  .openapi(createCategoryRoute, createCategoryHandler)
  .openapi(updateCategoryRoute, updateCategoryHandler)
  .openapi(deleteCategoryRoute, deleteCategoryHandler);
