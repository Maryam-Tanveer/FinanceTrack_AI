import type { RouteHandler } from '@hono/zod-openapi';
import { presentBill } from '../presenters/bill.presenter';
import { presentTransaction } from '../presenters/transaction.presenter';
import type {
  createBillRoute,
  deleteBillRoute,
  getBillRoute,
  listBillsRoute,
  payBillRoute,
  updateBillRoute,
} from '../routes/bill.routes';
import { createBill, deleteBill, getBill, listBills, payBill, updateBill } from '../services/bill.service';
import type { AuthedEnv } from '../types/app.types';

export const listBillsHandler: RouteHandler<typeof listBillsRoute, AuthedEnv> = async (c) => {
  const { bills, totals } = await listBills(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: bills.map(presentBill), totals }, 200);
};

export const createBillHandler: RouteHandler<typeof createBillRoute, AuthedEnv> = async (c) => {
  const bill = await createBill(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentBill(bill) }, 201);
};

export const getBillHandler: RouteHandler<typeof getBillRoute, AuthedEnv> = async (c) => {
  const bill = await getBill(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentBill(bill) }, 200);
};

export const updateBillHandler: RouteHandler<typeof updateBillRoute, AuthedEnv> = async (c) => {
  const bill = await updateBill(c.get('db'), c.get('user').id, c.req.valid('param').id, c.req.valid('json'));
  return c.json({ data: presentBill(bill) }, 200);
};

export const payBillHandler: RouteHandler<typeof payBillRoute, AuthedEnv> = async (c) => {
  const { transaction, bill } = await payBill(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json'),
  );
  return c.json({ data: { transaction: presentTransaction(transaction), bill: presentBill(bill) } }, 201);
};

export const deleteBillHandler: RouteHandler<typeof deleteBillRoute, AuthedEnv> = async (c) => {
  await deleteBill(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
