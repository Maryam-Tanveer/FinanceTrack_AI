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

const toData = ({ amount, ...rest }: Partial<BillInput>) => ({
  ...rest,
  ...(amount === undefined ? {} : { amount: toDbAmount(amount) }),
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
    db.recurringBill.update({ where: { id: billId }, data: { nextDueAt } }),
  ]);
  return { transaction: toTransaction(transaction), bill: toBill(bill) };
};
