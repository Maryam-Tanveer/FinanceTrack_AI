import type { RouteHandler } from '@hono/zod-openapi';
import type { exportTransactionsRoute, importTransactionsRoute } from '../routes/transaction.routes';
import { exportTransactionsCsv, importTransactions } from '../services/transaction-io.service';
import type { AuthedEnv } from '../types/app.types';

const toDate = (value: string | undefined) => (value ? new Date(value) : undefined);

export const exportTransactionsHandler: RouteHandler<typeof exportTransactionsRoute, AuthedEnv> = async (
  c,
) => {
  const { from, to, ...filters } = c.req.valid('query');
  const { csv } = await exportTransactionsCsv(c.get('db'), c.get('user').id, {
    ...filters,
    from: toDate(from),
    to: toDate(to),
  });
  const day = new Date().toISOString().slice(0, 10);
  return c.body(csv, 200, {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="fintrack-transactions-${day}.csv"`,
    'cache-control': 'no-store',
  });
};

export const importTransactionsHandler: RouteHandler<typeof importTransactionsRoute, AuthedEnv> = async (
  c,
) => {
  const body = c.req.valid('json');
  const result = await importTransactions(c.get('db'), c.get('user').id, body);
  return c.json({ data: result }, body.dryRun ? 200 : 201);
};
