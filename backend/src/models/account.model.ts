import type { Account as AccountRow, Prisma } from '#prisma';
import type { Db } from '../lib/prisma';
import type { Account, AccountType } from '../types/domain.types';
import type { AccountFlowSum, TransferInSum } from '../utils/ledger.util';
import { fromDbAmount, toDbAmount } from '../utils/money.util';

const toAccount = (row: AccountRow): Account => ({
  ...row,
  openingBalance: fromDbAmount(row.openingBalance),
});

export interface AccountInput {
  name: string;
  type: AccountType;
  institution?: string | null;
  currency?: string;
  openingBalance?: number;
  numberLast4?: string | null;
  sortOrder?: number;
  archivedAt?: Date | null;
}

const toData = ({ openingBalance, ...rest }: Partial<AccountInput>) => ({
  ...rest,
  ...(openingBalance === undefined ? {} : { openingBalance: toDbAmount(openingBalance) }),
});

export const listAccounts = async (
  db: Db,
  userId: string,
  { includeArchived }: { includeArchived: boolean },
): Promise<Account[]> => {
  const rows = await db.account.findMany({
    where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return rows.map(toAccount);
};

export const findAccount = async (db: Db, userId: string, id: string): Promise<Account | null> => {
  const row = await db.account.findFirst({ where: { id, userId } });
  return row ? toAccount(row) : null;
};

export const findAccountByName = async (db: Db, userId: string, name: string): Promise<Account | null> => {
  const row = await db.account.findFirst({ where: { userId, name: { equals: name, mode: 'insensitive' } } });
  return row ? toAccount(row) : null;
};

export const createAccount = async (db: Db, userId: string, input: AccountInput): Promise<Account> =>
  toAccount(
    await db.account.create({ data: { ...toData(input), name: input.name, type: input.type, userId } }),
  );

export const updateAccount = async (db: Db, id: string, input: Partial<AccountInput>): Promise<Account> =>
  toAccount(await db.account.update({ where: { id }, data: toData(input) }));

export const deleteAccount = async (db: Db, id: string): Promise<void> => {
  await db.account.delete({ where: { id } });
};

/** Counts everything that references the account (including soft-deleted transactions). */
export const countAccountReferences = async (db: Db, userId: string, accountId: string): Promise<number> => {
  const [transactions, goals, bills] = await Promise.all([
    db.transaction.count({ where: { userId, OR: [{ accountId }, { toAccountId: accountId }] } }),
    db.savingsGoal.count({ where: { userId, accountId } }),
    db.recurringBill.count({ where: { userId, accountId } }),
  ]);
  return transactions + goals + bills;
};

const activeTransactions = (userId: string, accountIds?: string[]): Prisma.TransactionWhereInput => ({
  userId,
  deletedAt: null,
  ...(accountIds ? { accountId: { in: accountIds } } : {}),
});

/** Totals per source account and type: the input for balance calculation. */
export const sumAccountFlows = async (
  db: Db,
  userId: string,
  accountIds?: string[],
): Promise<AccountFlowSum[]> => {
  const groups = await db.transaction.groupBy({
    by: ['accountId', 'type'],
    where: activeTransactions(userId, accountIds),
    _sum: { amount: true },
  });
  return groups.map((group) => ({
    accountId: group.accountId,
    type: group.type,
    amount: fromDbAmount(group._sum.amount ?? 0n),
  }));
};

export const sumTransfersIn = async (
  db: Db,
  userId: string,
  accountIds?: string[],
): Promise<TransferInSum[]> => {
  const groups = await db.transaction.groupBy({
    by: ['toAccountId'],
    where: {
      userId,
      deletedAt: null,
      type: 'TRANSFER',
      toAccountId: accountIds ? { in: accountIds } : { not: null },
    },
    _sum: { amount: true },
  });
  return groups.flatMap((group) =>
    group.toAccountId
      ? [{ toAccountId: group.toAccountId, amount: fromDbAmount(group._sum.amount ?? 0n) }]
      : [],
  );
};
