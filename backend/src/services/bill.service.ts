import { TZDate } from '@date-fns/tz';
import { DEFAULT_TIMEZONE } from '../config/constants';
import { ConflictError, type FieldIssue, NotFoundError, ValidationError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import { findAccount } from '../models/account.model';
import {
  type BillInput,
  createBill as insertBill,
  deleteBill as removeBill,
  findBill,
  listBills as findBills,
  recordBillPayment,
  updateBill as saveBill,
} from '../models/bill.model';
import { findCategory } from '../models/category.model';
import { findUserSettings } from '../models/user-settings.model';
import type { BillFrequency, RecurringBill, Transaction } from '../types/domain.types';
import {
  advanceDueDate,
  type BillStatus,
  billStatus,
  dayOfDueDate,
  dueDateFromDay,
  monthlyCost,
} from '../utils/bill.util';
import { resolveTimezone } from '../utils/date.util';
import { prepareTransaction } from './transaction.service';

export interface BillWithStatus extends RecurringBill {
  /** Due day (YYYY-MM-DD) in the user's timezone. */
  nextDueOn: string;
  daysUntilDue: number;
  status: BillStatus;
  monthlyCost: number;
}

const userTimezone = async (db: Db, userId: string) =>
  resolveTimezone((await findUserSettings(db, userId))?.timezone, DEFAULT_TIMEZONE);

const withStatus = (bill: RecurringBill, timezone: string): BillWithStatus => ({
  ...bill,
  nextDueOn: dayOfDueDate(bill.nextDueAt, timezone),
  ...billStatus(bill, TZDate.tz(timezone)),
  monthlyCost: monthlyCost(bill),
});

const getOwnedBill = async (db: Db, userId: string, id: string): Promise<RecurringBill> => {
  const bill = await findBill(db, userId, id);
  if (!bill) throw new NotFoundError('Bill');
  return bill;
};

/** The account and category a bill uses must be the user's own, active, and (for the category) an expense one. */
const assertReferences = async (
  db: Db,
  userId: string,
  { accountId, categoryId }: { accountId?: string | null; categoryId?: string | null },
) => {
  const [account, category] = await Promise.all([
    accountId ? findAccount(db, userId, accountId) : null,
    categoryId ? findCategory(db, userId, categoryId) : null,
  ]);
  const issues: FieldIssue[] = [
    accountId && (!account || account.archivedAt)
      ? { path: 'accountId', message: 'Choose an active account.' }
      : null,
    categoryId && (!category || category.archivedAt || category.type !== 'EXPENSE')
      ? { path: 'categoryId', message: 'Choose an active expense category.' }
      : null,
  ].filter((issue): issue is FieldIssue => issue !== null);
  if (issues.length) throw new ValidationError('The bill is invalid.', issues);
};

export interface BillOverview {
  bills: BillWithStatus[];
  totals: { monthlyCost: number; dueSoon: number; overdue: number };
}

export const listBills = async (
  db: Db,
  userId: string,
  options: { includeInactive: boolean },
): Promise<BillOverview> => {
  const [bills, timezone] = await Promise.all([findBills(db, userId, options), userTimezone(db, userId)]);
  const withStatuses = bills.map((bill) => withStatus(bill, timezone));
  const active = withStatuses.filter((bill) => bill.isActive);
  return {
    bills: withStatuses,
    totals: {
      monthlyCost: active.reduce((acc, bill) => acc + bill.monthlyCost, 0),
      dueSoon: active.filter((bill) => bill.status === 'due-soon').length,
      overdue: active.filter((bill) => bill.status === 'overdue').length,
    },
  };
};

export const getBill = async (db: Db, userId: string, id: string): Promise<BillWithStatus> => {
  const [bill, timezone] = await Promise.all([getOwnedBill(db, userId, id), userTimezone(db, userId)]);
  return withStatus(bill, timezone);
};

export interface CreateBillInput {
  name: string;
  amount: number;
  frequency: BillFrequency;
  /** YYYY-MM-DD in the user's timezone. */
  nextDueOn: string;
  remindDaysBefore?: number;
  autoLog?: boolean;
  accountId?: string | null;
  categoryId?: string | null;
}

export const createBill = async (
  db: Db,
  userId: string,
  { nextDueOn, ...input }: CreateBillInput,
): Promise<BillWithStatus> => {
  await assertReferences(db, userId, input);
  const timezone = await userTimezone(db, userId);
  const bill = await insertBill(db, userId, { ...input, nextDueAt: dueDateFromDay(nextDueOn, timezone) });
  return withStatus(bill, timezone);
};

export interface UpdateBillInput extends Partial<CreateBillInput> {
  isActive?: boolean;
}

export const updateBill = async (
  db: Db,
  userId: string,
  id: string,
  { nextDueOn, ...changes }: UpdateBillInput,
): Promise<BillWithStatus> => {
  const bill = await getOwnedBill(db, userId, id);
  await assertReferences(db, userId, {
    accountId: changes.accountId !== bill.accountId ? changes.accountId : null,
    categoryId: changes.categoryId !== bill.categoryId ? changes.categoryId : null,
  });
  const timezone = await userTimezone(db, userId);
  const update: Partial<BillInput> = {
    ...changes,
    ...(nextDueOn ? { nextDueAt: dueDateFromDay(nextDueOn, timezone) } : {}),
  };
  return withStatus(await saveBill(db, id, update), timezone);
};

export const deleteBill = async (db: Db, userId: string, id: string): Promise<void> => {
  await getOwnedBill(db, userId, id);
  await removeBill(db, id);
};

export interface PayBillInput {
  /** Defaults to the bill's amount. */
  amount?: number;
  /** Defaults to the bill's account. */
  accountId?: string;
  occurredAt?: string;
  note?: string;
}

/**
 * Logs one payment of the bill as an expense and moves the due date forward one period
 * (from the due date, not from today, so paying late keeps the cycle).
 */
export const payBill = async (
  db: Db,
  userId: string,
  id: string,
  input: PayBillInput,
): Promise<{ transaction: Transaction; bill: BillWithStatus }> => {
  const bill = await getOwnedBill(db, userId, id);
  if (!bill.isActive) throw new ConflictError('This bill is paused. Resume it to record a payment.');

  const accountId = input.accountId ?? bill.accountId;
  if (!accountId) {
    throw new ValidationError('Choose the account you paid from.', [
      { path: 'accountId', message: 'Choose the account you paid from.' },
    ]);
  }

  const timezone = await userTimezone(db, userId);
  const payment = await prepareTransaction(db, userId, {
    type: 'EXPENSE',
    amount: input.amount ?? bill.amount,
    accountId,
    categoryId: bill.categoryId,
    note: input.note ?? bill.name,
    occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
    recurringBillId: bill.id,
  });
  const result = await recordBillPayment(
    db,
    userId,
    bill.id,
    payment,
    advanceDueDate(bill.nextDueAt, bill.frequency, timezone),
  );
  return { transaction: result.transaction, bill: withStatus(result.bill, timezone) };
};
