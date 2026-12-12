import type { Prisma, Transaction as TransactionRow } from '#prisma';
import type { Db } from '../lib/prisma';
import type { Transaction, TransactionSource, TransactionType } from '../types/domain.types';
import { fromDbAmount, fromDbAmountOrNull, toDbAmount } from '../utils/money.util';

export const toTransaction = (row: TransactionRow): Transaction => ({
  ...row,
  amount: fromDbAmount(row.amount),
  originalAmount: fromDbAmountOrNull(row.originalAmount),
  exchangeRate: row.exchangeRate === null ? null : Number(row.exchangeRate.toString()),
});

export interface TransactionData {
  type: TransactionType;
  amount: number;
  currency: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  personId: string | null;
  note: string | null;
  tags: string[];
  occurredAt: Date;
  source: TransactionSource;
  rawInput: string | null;
  aiConfidence: number | null;
  originalAmount: number | null;
  originalCurrency: string | null;
  exchangeRate: number | null;
  recurringBillId: string | null;
}

export const toRowData = (data: Partial<TransactionData>) => {
  const { amount, originalAmount, ...rest } = data;
  return {
    ...rest,
    ...(amount === undefined ? {} : { amount: toDbAmount(amount) }),
    ...(originalAmount === undefined
      ? {}
      : { originalAmount: originalAmount === null ? null : toDbAmount(originalAmount) }),
  };
};

export interface TransactionFilters {
  from?: Date;
  to?: Date;
  type?: TransactionType;
  /** Matches transactions from or to this account. */
  accountId?: string;
  categoryId?: string;
  personId?: string;
  search?: string;
}

const buildWhere = (userId: string, filters: TransactionFilters): Prisma.TransactionWhereInput => ({
  userId,
  deletedAt: null,
  ...(filters.type ? { type: filters.type } : {}),
  ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
  ...(filters.personId ? { personId: filters.personId } : {}),
  ...(filters.from || filters.to
    ? {
        occurredAt: {
          ...(filters.from ? { gte: filters.from } : {}),
          ...(filters.to ? { lt: filters.to } : {}),
        },
      }
    : {}),
  AND: [
    ...(filters.accountId
      ? [{ OR: [{ accountId: filters.accountId }, { toAccountId: filters.accountId }] }]
      : []),
    ...(filters.search
      ? [
          {
            OR: [
              { note: { contains: filters.search, mode: 'insensitive' as const } },
              { rawInput: { contains: filters.search, mode: 'insensitive' as const } },
            ],
          },
        ]
      : []),
  ],
});

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/** Newest first. `cursor` is the id of the last item of the previous page. */
export const listTransactions = async (
  db: Db,
  userId: string,
  filters: TransactionFilters,
  { limit, cursor }: { limit: number; cursor?: string },
): Promise<Page<Transaction>> => {
  const rows = await db.transaction.findMany({
    where: buildWhere(userId, filters),
    orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, limit).map(toTransaction);
  return { items, nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
};

/** Finds a transaction owned by the user, optionally including soft-deleted ones. */
export const findTransaction = async (
  db: Db,
  userId: string,
  id: string,
  { includeDeleted = false }: { includeDeleted?: boolean } = {},
): Promise<Transaction | null> => {
  const row = await db.transaction.findFirst({
    where: { id, userId, ...(includeDeleted ? {} : { deletedAt: null }) },
  });
  return row ? toTransaction(row) : null;
};

export const createTransaction = async (
  db: Db,
  userId: string,
  data: TransactionData,
): Promise<Transaction> =>
  toTransaction(
    await db.transaction.create({
      data: { ...toRowData(data), userId } as Prisma.TransactionUncheckedCreateInput,
    }),
  );

export const updateTransaction = async (
  db: Db,
  id: string,
  data: Partial<TransactionData>,
): Promise<Transaction> =>
  toTransaction(await db.transaction.update({ where: { id }, data: toRowData(data) }));

export const setTransactionDeleted = async (
  db: Db,
  id: string,
  deletedAt: Date | null,
): Promise<Transaction> => toTransaction(await db.transaction.update({ where: { id }, data: { deletedAt } }));

/** The most recent active transaction from a channel created after `since`, e.g. for /undo in Telegram. */
export const findLatestTransaction = async (
  db: Db,
  userId: string,
  { source, since }: { source: TransactionSource; since: Date },
): Promise<Transaction | null> => {
  const row = await db.transaction.findFirst({
    where: { userId, source, deletedAt: null, createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
  });
  return row ? toTransaction(row) : null;
};

/** Type, amount and time of an account's own transactions in a window: what import compares against. */
export const listAccountMovements = async (
  db: Db,
  userId: string,
  accountId: string,
  { from, to }: { from: Date; to: Date },
): Promise<{ type: TransactionType; amount: number; occurredAt: Date }[]> => {
  const rows = await db.transaction.findMany({
    where: { userId, accountId, deletedAt: null, occurredAt: { gte: from, lt: to } },
    select: { type: true, amount: true, occurredAt: true },
  });
  return rows.map((row) => ({ ...row, amount: fromDbAmount(row.amount) }));
};

/** Inserts many transactions in one statement; all or nothing. Returns how many were written. */
export const createTransactions = async (
  db: Db,
  userId: string,
  data: readonly TransactionData[],
): Promise<number> => {
  const result = await db.transaction.createMany({
    data: data.map((item) => ({ ...toRowData(item), userId }) as Prisma.TransactionCreateManyInput),
  });
  return result.count;
};
