import type { RouteHandler } from '@hono/zod-openapi';
import { presentCategory } from '../presenters/category.presenter';
import type {
  createCategoryRoute,
  deleteCategoryRoute,
  listCategoriesRoute,
  updateCategoryRoute,
} from '../routes/category.routes';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../services/category.service';
import type { AuthedEnv } from '../types/app.types';

export const listCategoriesHandler: RouteHandler<typeof listCategoriesRoute, AuthedEnv> = async (c) => {
  const categories = await listCategories(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: categories.map(presentCategory) }, 200);
};

export const createCategoryHandler: RouteHandler<typeof createCategoryRoute, AuthedEnv> = async (c) => {
  const category = await createCategory(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentCategory(category) }, 201);
};

export const updateCategoryHandler: RouteHandler<typeof updateCategoryRoute, AuthedEnv> = async (c) => {
  const category = await updateCategory(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json'),
  );
  return c.json({ data: presentCategory(category) }, 200);
};

export const deleteCategoryHandler: RouteHandler<typeof deleteCategoryRoute, AuthedEnv> = async (c) => {
  await deleteCategory(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
