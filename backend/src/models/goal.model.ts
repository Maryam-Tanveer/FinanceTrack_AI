import type { SavingsGoal as GoalRow } from '#prisma';
import type { Db } from '../lib/prisma';
import type { SavingsGoal } from '../types/domain.types';
import { fromDbAmount, toDbAmount } from '../utils/money.util';

const toGoal = (row: GoalRow): SavingsGoal => ({
  ...row,
  targetAmount: fromDbAmount(row.targetAmount),
  savedAmount: fromDbAmount(row.savedAmount),
  targetDate: row.targetDate ? row.targetDate.toISOString().slice(0, 10) : null,
});

export interface GoalInput {
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
  accountId: string | null;
  achievedAt: Date | null;
  archivedAt: Date | null;
}

const toData = ({ targetAmount, savedAmount, targetDate, ...rest }: Partial<GoalInput>) => ({
  ...rest,
  ...(targetAmount === undefined ? {} : { targetAmount: toDbAmount(targetAmount) }),
  ...(savedAmount === undefined ? {} : { savedAmount: toDbAmount(savedAmount) }),
  // A Postgres DATE: stored as midnight UTC of that calendar day.
  ...(targetDate === undefined
    ? {}
    : { targetDate: targetDate ? new Date(`${targetDate}T00:00:00.000Z`) : null }),
});

export const listGoals = async (
  db: Db,
  userId: string,
  { includeArchived }: { includeArchived: boolean },
): Promise<SavingsGoal[]> =>
  (
    await db.savingsGoal.findMany({
      where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
      orderBy: [{ achievedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    })
  ).map(toGoal);

export const findGoal = async (db: Db, userId: string, id: string): Promise<SavingsGoal | null> => {
  const row = await db.savingsGoal.findFirst({ where: { id, userId } });
  return row ? toGoal(row) : null;
};

export const findGoalByName = (db: Db, userId: string, name: string) =>
  db.savingsGoal.findFirst({
    where: { userId, name: { equals: name, mode: 'insensitive' } },
    select: { id: true },
  });

export const createGoal = async (
  db: Db,
  userId: string,
  input: Partial<GoalInput> & { name: string; targetAmount: number },
): Promise<SavingsGoal> =>
  toGoal(
    await db.savingsGoal.create({
      data: { ...toData(input), name: input.name, targetAmount: toDbAmount(input.targetAmount), userId },
    }),
  );

export const updateGoal = async (db: Db, id: string, input: Partial<GoalInput>): Promise<SavingsGoal> =>
  toGoal(await db.savingsGoal.update({ where: { id }, data: toData(input) }));

/**
 * Adds (or, when negative, withdraws) money in one atomic update. Returns false when a
 * withdrawal is larger than what is saved, so two requests at once can't overdraw a goal.
 */
export const addToGoal = async (db: Db, userId: string, id: string, amount: number): Promise<boolean> => {
  const delta = toDbAmount(amount);
  const { count } = await db.savingsGoal.updateMany({
    where: { id, userId, ...(amount < 0 ? { savedAmount: { gte: -delta } } : {}) },
    data: { savedAmount: { increment: delta } },
  });
  return count === 1;
};

export const deleteGoal = async (db: Db, id: string): Promise<void> => {
  await db.savingsGoal.delete({ where: { id } });
};
