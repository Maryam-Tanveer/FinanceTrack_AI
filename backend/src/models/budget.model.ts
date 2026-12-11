import type { Budget as BudgetRow } from '#prisma';
import type { Db } from '../lib/prisma';
import type { Budget } from '../types/domain.types';
import { fromDbAmount, toDbAmount } from '../utils/money.util';

const toBudget = (row: BudgetRow): Budget => ({ ...row, amount: fromDbAmount(row.amount) });

export const listBudgets = async (db: Db, userId: string): Promise<Budget[]> =>
  (await db.budget.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })).map(toBudget);

export const findBudget = async (db: Db, userId: string, id: string): Promise<Budget | null> => {
  const row = await db.budget.findFirst({ where: { id, userId } });
  return row ? toBudget(row) : null;
};

export const findBudgetByCategory = async (db: Db, userId: string, categoryId: string) =>
  db.budget.findFirst({ where: { userId, categoryId }, select: { id: true } });

export const createBudget = async (
  db: Db,
  userId: string,
  input: { categoryId: string; amount: number; alertThresholdPct?: number },
): Promise<Budget> =>
  toBudget(await db.budget.create({ data: { ...input, amount: toDbAmount(input.amount), userId } }));

export const updateBudget = async (
  db: Db,
  id: string,
  { amount, ...rest }: { amount?: number; alertThresholdPct?: number },
): Promise<Budget> =>
  toBudget(
    await db.budget.update({
      where: { id },
      data: { ...rest, ...(amount === undefined ? {} : { amount: toDbAmount(amount) }) },
    }),
  );

export const deleteBudget = async (db: Db, id: string): Promise<void> => {
  await db.budget.delete({ where: { id } });
};
