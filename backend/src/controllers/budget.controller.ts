import type { RouteHandler } from '@hono/zod-openapi';
import { presentBudget, presentBudgetOverview } from '../presenters/budget.presenter';
import type {
  createBudgetRoute,
  deleteBudgetRoute,
  getBudgetRoute,
  listBudgetsRoute,
  updateBudgetRoute,
} from '../routes/budget.routes';
import { createBudget, deleteBudget, getBudget, listBudgets, updateBudget } from '../services/budget.service';
import type { AuthedEnv } from '../types/app.types';

export const listBudgetsHandler: RouteHandler<typeof listBudgetsRoute, AuthedEnv> = async (c) => {
  const overview = await listBudgets(c.get('db'), c.get('user').id, c.req.valid('query').date);
  return c.json(presentBudgetOverview(overview), 200);
};

export const createBudgetHandler: RouteHandler<typeof createBudgetRoute, AuthedEnv> = async (c) => {
  const budget = await createBudget(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentBudget(budget) }, 201);
};

export const getBudgetHandler: RouteHandler<typeof getBudgetRoute, AuthedEnv> = async (c) => {
  const budget = await getBudget(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentBudget(budget) }, 200);
};

export const updateBudgetHandler: RouteHandler<typeof updateBudgetRoute, AuthedEnv> = async (c) => {
  const budget = await updateBudget(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json'),
  );
  return c.json({ data: presentBudget(budget) }, 200);
};

export const deleteBudgetHandler: RouteHandler<typeof deleteBudgetRoute, AuthedEnv> = async (c) => {
  await deleteBudget(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
