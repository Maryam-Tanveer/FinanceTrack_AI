import type { RouteHandler } from '@hono/zod-openapi';
import { presentGoal } from '../presenters/goal.presenter';
import type {
  contributeRoute,
  createGoalRoute,
  deleteGoalRoute,
  getGoalRoute,
  listGoalsRoute,
  updateGoalRoute,
} from '../routes/goal.routes';
import {
  contributeToGoal,
  createGoal,
  deleteGoal,
  getGoal,
  listGoals,
  updateGoal,
} from '../services/goal.service';
import type { AuthedEnv } from '../types/app.types';

export const listGoalsHandler: RouteHandler<typeof listGoalsRoute, AuthedEnv> = async (c) => {
  const goals = await listGoals(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: goals.map(presentGoal) }, 200);
};

export const createGoalHandler: RouteHandler<typeof createGoalRoute, AuthedEnv> = async (c) => {
  const goal = await createGoal(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentGoal(goal) }, 201);
};

export const getGoalHandler: RouteHandler<typeof getGoalRoute, AuthedEnv> = async (c) => {
  const goal = await getGoal(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentGoal(goal) }, 200);
};

export const updateGoalHandler: RouteHandler<typeof updateGoalRoute, AuthedEnv> = async (c) => {
  const goal = await updateGoal(c.get('db'), c.get('user').id, c.req.valid('param').id, c.req.valid('json'));
  return c.json({ data: presentGoal(goal) }, 200);
};

export const contributeHandler: RouteHandler<typeof contributeRoute, AuthedEnv> = async (c) => {
  const goal = await contributeToGoal(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json').amount,
  );
  return c.json({ data: presentGoal(goal) }, 200);
};

export const deleteGoalHandler: RouteHandler<typeof deleteGoalRoute, AuthedEnv> = async (c) => {
  await deleteGoal(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
