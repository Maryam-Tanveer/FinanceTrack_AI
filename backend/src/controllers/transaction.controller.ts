import type { RouteHandler } from '@hono/zod-openapi';
import { presentTransaction } from '../presenters/transaction.presenter';
import type {
  createTransactionRoute,
  deleteTransactionRoute,
  getTransactionRoute,
  listTransactionsRoute,
  restoreTransactionRoute,
  updateTransactionRoute,
} from '../routes/transaction.routes';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  restoreTransaction,
  updateTransaction,
} from '../services/transaction.service';
import type { AuthedEnv } from '../types/app.types';

const toDate = (value: string | undefined) => (value ? new Date(value) : undefined);

export const listTransactionsHandler: RouteHandler<typeof listTransactionsRoute, AuthedEnv> = async (c) => {
  const { cursor, limit, from, to, ...filters } = c.req.valid('query');
  const page = await listTransactions(
    c.get('db'),
    c.get('user').id,
    { ...filters, from: toDate(from), to: toDate(to) },
    { cursor, limit },
  );
  return c.json({ data: page.items.map(presentTransaction), nextCursor: page.nextCursor }, 200);
};

export const createTransactionHandler: RouteHandler<typeof createTransactionRoute, AuthedEnv> = async (c) => {
  const { occurredAt, ...input } = c.req.valid('json');
  const transaction = await createTransaction(c.get('db'), c.get('user').id, {
    ...input,
    occurredAt: toDate(occurredAt),
  });
  return c.json({ data: presentTransaction(transaction) }, 201);
};

export const getTransactionHandler: RouteHandler<typeof getTransactionRoute, AuthedEnv> = async (c) => {
  const transaction = await getTransaction(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentTransaction(transaction) }, 200);
};

export const updateTransactionHandler: RouteHandler<typeof updateTransactionRoute, AuthedEnv> = async (c) => {
  const { occurredAt, ...changes } = c.req.valid('json');
  const transaction = await updateTransaction(c.get('db'), c.get('user').id, c.req.valid('param').id, {
    ...changes,
    ...(occurredAt ? { occurredAt: new Date(occurredAt) } : {}),
  });
  return c.json({ data: presentTransaction(transaction) }, 200);
};

export const deleteTransactionHandler: RouteHandler<typeof deleteTransactionRoute, AuthedEnv> = async (c) => {
  const transaction = await deleteTransaction(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentTransaction(transaction) }, 200);
};

export const restoreTransactionHandler: RouteHandler<typeof restoreTransactionRoute, AuthedEnv> = async (
  c,
) => {
  const transaction = await restoreTransaction(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentTransaction(transaction) }, 200);
};
