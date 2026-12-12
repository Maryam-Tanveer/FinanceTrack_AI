import type { Prisma, RecurringBill as BillRow } from '#prisma';
import type { Db } from '../lib/prisma';
import type { BillFrequency, RecurringBill, Transaction } from '../types/domain.types';
import { fromDbAmount, toDbAmount } from '../utils/money.util';
import { type TransactionData, toRowData, toTransaction } from './transaction.model';

const toBill = (row: BillRow): RecurringBill => ({ ...row, amount: fromDbAmount(row.amount) });

export interface BillInput {
  name: string;
  amount: number;
  frequency: BillFrequency;
  nextDueAt: Date;
  remindDaysBefore: number;
  autoLog: boolean;
  accountId: string | null;
  categoryId: string | null;
  isActive: boolean;
}

/** A new due date always gets a fresh reminder, so moving the date clears the "sent" mark. */
const toData = ({ amount, ...rest }: Partial<BillInput>) => ({
  ...rest,
  ...(amount === undefined ? {} : { amount: toDbAmount(amount) }),
  ...(rest.nextDueAt === undefined ? {} : { reminderSentAt: null }),
});

export const listBills = async (
  db: Db,
  userId: string,
  { includeInactive }: { includeInactive: boolean },
): Promise<RecurringBill[]> =>
  (
    await db.recurringBill.findMany({
      where: { userId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: [{ nextDueAt: 'asc' }, { name: 'asc' }],
    })
  ).map(toBill);

export const findBill = async (db: Db, userId: string, id: string): Promise<RecurringBill | null> => {
  const row = await db.recurringBill.findFirst({ where: { id, userId } });
  return row ? toBill(row) : null;
};

export const createBill = async (
  db: Db,
  userId: string,
  input: Partial<BillInput> & Pick<BillInput, 'name' | 'amount' | 'nextDueAt'>,
): Promise<RecurringBill> =>
  toBill(
    await db.recurringBill.create({
      data: {
        ...toData(input),
        name: input.name,
        amount: toDbAmount(input.amount),
        nextDueAt: input.nextDueAt,
        userId,
      },
    }),
  );

export const updateBill = async (db: Db, id: string, input: Partial<BillInput>): Promise<RecurringBill> =>
  toBill(await db.recurringBill.update({ where: { id }, data: toData(input) }));

export const deleteBill = async (db: Db, id: string): Promise<void> => {
  await db.recurringBill.delete({ where: { id } });
};

/** Records a payment: the expense and the bill's next due date are written together or not at all. */
export const recordBillPayment = async (
  db: Db,
  userId: string,
  billId: string,
  payment: TransactionData,
  nextDueAt: Date,
): Promise<{ transaction: Transaction; bill: RecurringBill }> => {
  const [transaction, bill] = await db.$transaction([
    db.transaction.create({
      data: { ...toRowData(payment), userId } as Prisma.TransactionUncheckedCreateInput,
    }),
    db.recurringBill.update({ where: { id: billId }, data: { nextDueAt, reminderSentAt: null } }),
  ]);
  return { transaction: toTransaction(transaction), bill: toBill(bill) };
};

/**
 * Automatic bills whose due date has come, across all users (for the scheduled job), oldest first.
 * Each one is then handled with its owner's id.
 */
export const findBillsToAutoLog = async (db: Db, now: Date, limit: number): Promise<RecurringBill[]> =>
  (
    await db.recurringBill.findMany({
      where: { isActive: true, autoLog: true, accountId: { not: null }, nextDueAt: { lte: now } },
      orderBy: { nextDueAt: 'asc' },
      take: limit,
    })
  ).map(toBill);

/**
 * Active bills due between `from` and `until` whose reminder hasn't gone out yet, across all
 * users. Bills already past due are left out, so they can't crowd out the ones still to come.
 */
export const findBillsAwaitingReminder = async (
  db: Db,
  { from, until }: { from: Date; until: Date },
  limit: number,
): Promise<RecurringBill[]> =>
  (
    await db.recurringBill.findMany({
      where: { isActive: true, reminderSentAt: null, nextDueAt: { gte: from, lte: until } },
      orderBy: { nextDueAt: 'asc' },
      take: limit,
    })
  ).map(toBill);

export const markBillReminded = async (db: Db, userId: string, id: string, at: Date): Promise<void> => {
  await db.recurringBill.updateMany({ where: { id, userId }, data: { reminderSentAt: at } });
};
