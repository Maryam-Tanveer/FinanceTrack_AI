import type { Prisma } from '#prisma';
import type { Db } from '../lib/prisma';
import type { DateRange } from '../utils/date.util';
import { fromDbAmount } from '../utils/money.util';
import { CASHFLOW_TYPES, type CashflowPoint, type CashflowSum, type CategorySum } from '../utils/stats.util';

export interface CashflowScope extends DateRange {
  currency: string;
}

/** Rows are filtered to CASHFLOW_TYPES, which is why the `type` casts below are safe. */
const cashflowWhere = (userId: string, scope: CashflowScope): Prisma.TransactionWhereInput => ({
  userId,
  deletedAt: null,
  currency: scope.currency,
  type: { in: [...CASHFLOW_TYPES] },
  occurredAt: { gte: scope.from, lt: scope.to },
});

/** Income and expense totals within the scope. */
export const sumCashflow = async (db: Db, userId: string, scope: CashflowScope): Promise<CashflowSum[]> => {
  const groups = await db.transaction.groupBy({
    by: ['type'],
    where: cashflowWhere(userId, scope),
    _sum: { amount: true },
    _count: { _all: true },
  });
  return groups.map((group) => ({
    type: group.type as CashflowSum['type'],
    amount: fromDbAmount(group._sum.amount ?? 0n),
    count: group._count._all,
  }));
};

/** Income and expense totals per category within the scope. */
export const sumCashflowByCategory = async (
  db: Db,
  userId: string,
  scope: CashflowScope,
): Promise<CategorySum[]> => {
  const groups = await db.transaction.groupBy({
    by: ['type', 'categoryId'],
    where: cashflowWhere(userId, scope),
    _sum: { amount: true },
    _count: { _all: true },
  });
  return groups.map((group) => ({
    categoryId: group.categoryId,
    type: group.type as CategorySum['type'],
    amount: fromDbAmount(group._sum.amount ?? 0n),
    count: group._count._all,
  }));
};

/** Individual income and expense amounts within the scope, for bucketing by time. */
export const listCashflowPoints = async (
  db: Db,
  userId: string,
  scope: CashflowScope,
): Promise<CashflowPoint[]> => {
  const rows = await db.transaction.findMany({
    where: cashflowWhere(userId, scope),
    select: { type: true, amount: true, occurredAt: true },
  });
  return rows.map((row) => ({
    type: row.type as CashflowPoint['type'],
    amount: fromDbAmount(row.amount),
    occurredAt: row.occurredAt,
  }));
};
