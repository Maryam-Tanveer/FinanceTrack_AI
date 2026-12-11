import type { RouteHandler } from '@hono/zod-openapi';
import { presentAccount } from '../presenters/account.presenter';
import type {
  createAccountRoute,
  deleteAccountRoute,
  getAccountRoute,
  listAccountsRoute,
  updateAccountRoute,
} from '../routes/account.routes';
import {
  createAccount,
  deleteAccount,
  getAccount,
  listAccounts,
  updateAccount,
} from '../services/account.service';
import type { AuthedEnv } from '../types/app.types';

export const listAccountsHandler: RouteHandler<typeof listAccountsRoute, AuthedEnv> = async (c) => {
  const { includeArchived } = c.req.valid('query');
  const { accounts, totals } = await listAccounts(c.get('db'), c.get('user').id, { includeArchived });
  return c.json({ data: accounts.map(presentAccount), totals }, 200);
};

export const createAccountHandler: RouteHandler<typeof createAccountRoute, AuthedEnv> = async (c) => {
  const account = await createAccount(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentAccount(account) }, 201);
};

export const getAccountHandler: RouteHandler<typeof getAccountRoute, AuthedEnv> = async (c) => {
  const account = await getAccount(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentAccount(account) }, 200);
};

export const updateAccountHandler: RouteHandler<typeof updateAccountRoute, AuthedEnv> = async (c) => {
  const account = await updateAccount(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json'),
  );
  return c.json({ data: presentAccount(account) }, 200);
};

export const deleteAccountHandler: RouteHandler<typeof deleteAccountRoute, AuthedEnv> = async (c) => {
  await deleteAccount(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
