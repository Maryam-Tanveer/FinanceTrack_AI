import type {
  GroupExpense as ExpenseRow,
  GroupExpenseShare as ShareRow,
  GroupSettlement as SettlementRow,
  Prisma,
} from '#prisma';
import type { Db } from '../lib/prisma';
import type {
  Group,
  GroupExpense,
  GroupInvite,
  GroupMember,
  GroupRole,
  GroupSettlement,
  SplitMethod,
} from '../types/domain.types';
import { fromDbAmount, toDbAmount } from '../utils/money.util';
import type { BalanceInputs, Share } from '../utils/split.util';

/** A share as stored: the amount owed plus what was entered for it (see the schema). */
export type StoredShare = Share & { value: number | null };

/*
 * Groups are shared, so nothing here is scoped by one user id. The group service checks that the
 * caller is an active member of the group before calling any of these with its id.
 */

const groupSelect = {
  id: true,
  name: true,
  description: true,
  currency: true,
  createdById: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.GroupSelect;

// ── Groups and membership ───────────────────────────────────────────────────

export const findActiveMembership = (db: Db, groupId: string, userId: string): Promise<GroupMember | null> =>
  db.groupMember.findFirst({ where: { groupId, userId, leftAt: null } });

export const findGroup = (db: Db, id: string): Promise<Group | null> =>
  db.group.findUnique({ where: { id }, select: groupSelect });

/** Groups the user is an active member of, active ones first, most recently changed first. */
export const listGroupsForUser = (
  db: Db,
  userId: string,
  { includeArchived }: { includeArchived: boolean },
): Promise<Group[]> =>
  db.group.findMany({
    where: {
      members: { some: { userId, leftAt: null } },
      ...(includeArchived ? {} : { archivedAt: null }),
    },
    select: groupSelect,
    orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, { updatedAt: 'desc' }],
  });

/** The group and its creator as the owner, together. */
export const createGroupWithOwner = (
  db: Db,
  userId: string,
  input: { name: string; description: string | null; currency: string },
  displayName: string,
): Promise<Group> =>
  db.group.create({
    data: { ...input, createdById: userId, members: { create: { userId, displayName, role: 'OWNER' } } },
    select: groupSelect,
  });

export const updateGroup = (
  db: Db,
  id: string,
  data: { name?: string; description?: string | null; archivedAt?: Date | null },
): Promise<Group> => db.group.update({ where: { id }, data, select: groupSelect });

/** Deletes the group with its members, expenses, settlements and invites. */
export const deleteGroup = async (db: Db, id: string): Promise<void> => {
  // Members can't be deleted while expenses or payments mention them (those links protect the
  // history), so those go first; shares go with their expense, members and invites with the group.
  await db.$transaction([
    db.groupSettlement.deleteMany({ where: { groupId: id } }),
    db.groupExpense.deleteMany({ where: { groupId: id } }),
    db.group.delete({ where: { id } }),
  ]);
};

/** Marks the group as changed, so the list puts it first. */
export const touchGroup = async (db: Db, id: string): Promise<void> => {
  await db.group.update({ where: { id }, data: { updatedAt: new Date() } });
};

// ── Members ─────────────────────────────────────────────────────────────────

/** Everyone who is or was in the group, in the order they joined. */
export const listMembers = (db: Db, groupId: string): Promise<GroupMember[]> =>
  db.groupMember.findMany({ where: { groupId }, orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }] });

export const createMember = (
  db: Db,
  groupId: string,
  data: { displayName: string; userId?: string | null; role?: GroupRole },
): Promise<GroupMember> => db.groupMember.create({ data: { ...data, groupId } });

export const updateMember = (
  db: Db,
  id: string,
  data: { displayName?: string; role?: GroupRole; userId?: string | null; leftAt?: Date | null },
): Promise<GroupMember> => db.groupMember.update({ where: { id }, data });

export const deleteMember = async (db: Db, id: string): Promise<void> => {
  await db.groupMember.delete({ where: { id } });
};

/** Expenses, shares and settlements that mention the member (removed members with history are kept). */
export const countMemberActivity = async (db: Db, memberId: string): Promise<number> => {
  const [paid, shares, settlements] = await Promise.all([
    db.groupExpense.count({ where: { paidByMemberId: memberId } }),
    db.groupExpenseShare.count({ where: { memberId } }),
    db.groupSettlement.count({ where: { OR: [{ fromMemberId: memberId }, { toMemberId: memberId }] } }),
  ]);
  return paid + shares + settlements;
};

/** Groups where the user is the owner, for handing them over before the account is deleted. */
export const listOwnedMemberships = (db: Db, userId: string): Promise<GroupMember[]> =>
  db.groupMember.findMany({ where: { userId, role: 'OWNER', leftAt: null } });

// ── Expenses ────────────────────────────────────────────────────────────────

type ExpenseWithShares = ExpenseRow & { shares: Pick<ShareRow, 'memberId' | 'amount' | 'value'>[] };

const sharesInclude = { shares: { select: { memberId: true, amount: true, value: true } } } as const;

const toExpense = ({
  shares,
  billCode: _billCode,
  source: _source,
  deletedAt: _deletedAt,
  ...row
}: ExpenseWithShares): GroupExpense => ({
  ...row,
  amount: fromDbAmount(row.amount),
  shares: shares.map((share) => ({
    memberId: share.memberId,
    amount: fromDbAmount(share.amount),
    value: share.value,
  })),
});

export interface ExpenseData {
  paidByMemberId: string;
  description: string;
  amount: number;
  splitMethod: SplitMethod;
  occurredAt: Date;
}

const toShareRows = (shares: readonly StoredShare[]) =>
  shares.map((share) => ({ memberId: share.memberId, amount: toDbAmount(share.amount), value: share.value }));

/** Newest first. */
export const listExpenses = async (db: Db, groupId: string, limit: number): Promise<GroupExpense[]> =>
  (
    await db.groupExpense.findMany({
      where: { groupId, deletedAt: null },
      include: sharesInclude,
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: limit,
    })
  ).map(toExpense);

export const findExpense = async (db: Db, groupId: string, id: string): Promise<GroupExpense | null> => {
  const row = await db.groupExpense.findFirst({
    where: { id, groupId, deletedAt: null },
    include: sharesInclude,
  });
  return row ? toExpense(row) : null;
};

export const createExpense = async (
  db: Db,
  groupId: string,
  createdById: string,
  data: ExpenseData,
  shares: readonly StoredShare[],
): Promise<GroupExpense> =>
  toExpense(
    await db.groupExpense.create({
      data: {
        ...data,
        amount: toDbAmount(data.amount),
        groupId,
        createdById,
        shares: { create: toShareRows(shares) },
      },
      include: sharesInclude,
    }),
  );

/** Replaces the expense and all of its shares in one go. */
export const replaceExpense = async (
  db: Db,
  id: string,
  data: ExpenseData,
  shares: readonly StoredShare[],
): Promise<GroupExpense> => {
  const [, row] = await db.$transaction([
    db.groupExpenseShare.deleteMany({ where: { expenseId: id } }),
    db.groupExpense.update({
      where: { id },
      data: { ...data, amount: toDbAmount(data.amount), shares: { create: toShareRows(shares) } },
      include: sharesInclude,
    }),
  ]);
  return toExpense(row);
};

/** Soft delete: the expense disappears from balances and lists but its row is kept. */
export const deleteExpense = async (db: Db, id: string, at: Date): Promise<void> => {
  await db.groupExpense.update({ where: { id }, data: { deletedAt: at } });
};

// ── Settlements ─────────────────────────────────────────────────────────────

const toSettlement = (row: SettlementRow): GroupSettlement => ({ ...row, amount: fromDbAmount(row.amount) });

export const listSettlements = async (db: Db, groupId: string, limit: number): Promise<GroupSettlement[]> =>
  (
    await db.groupSettlement.findMany({
      where: { groupId },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: limit,
    })
  ).map(toSettlement);

export const findSettlement = async (
  db: Db,
  groupId: string,
  id: string,
): Promise<GroupSettlement | null> => {
  const row = await db.groupSettlement.findFirst({ where: { id, groupId } });
  return row ? toSettlement(row) : null;
};

export const createSettlement = async (
  db: Db,
  groupId: string,
  createdById: string,
  data: { fromMemberId: string; toMemberId: string; amount: number; note: string | null; occurredAt: Date },
): Promise<GroupSettlement> =>
  toSettlement(
    await db.groupSettlement.create({
      data: { ...data, amount: toDbAmount(data.amount), groupId, createdById },
    }),
  );

export const deleteSettlement = async (db: Db, id: string): Promise<void> => {
  await db.groupSettlement.delete({ where: { id } });
};

// ── Balances ────────────────────────────────────────────────────────────────

const sumMap = <K extends string>(
  rows: ({ [key in K]: string } & { _sum: { amount: bigint | null } })[],
  key: K,
) => new Map(rows.map((row) => [row[key], fromDbAmount(row._sum.amount ?? 0n)]));

/** Totals per member that their balances are computed from (deleted expenses don't count). */
export const sumGroupMoney = async (db: Db, groupId: string): Promise<BalanceInputs> => {
  const [paid, owed, settledOut, settledIn] = await Promise.all([
    db.groupExpense.groupBy({
      by: ['paidByMemberId'],
      where: { groupId, deletedAt: null },
      _sum: { amount: true },
    }),
    db.groupExpenseShare.groupBy({
      by: ['memberId'],
      where: { expense: { groupId, deletedAt: null } },
      _sum: { amount: true },
    }),
    db.groupSettlement.groupBy({ by: ['fromMemberId'], where: { groupId }, _sum: { amount: true } }),
    db.groupSettlement.groupBy({ by: ['toMemberId'], where: { groupId }, _sum: { amount: true } }),
  ]);
  return {
    paid: sumMap(paid, 'paidByMemberId'),
    owed: sumMap(owed, 'memberId'),
    settledOut: sumMap(settledOut, 'fromMemberId'),
    settledIn: sumMap(settledIn, 'toMemberId'),
  };
};

// ── Invites ─────────────────────────────────────────────────────────────────

const inviteSelect = {
  id: true,
  groupId: true,
  code: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
} satisfies Prisma.GroupInviteSelect;

export const createInvite = (
  db: Db,
  data: { groupId: string; code: string; createdById: string; expiresAt: Date },
): Promise<GroupInvite> => db.groupInvite.create({ data, select: inviteSelect });

export const findInviteByCode = (db: Db, code: string): Promise<GroupInvite | null> =>
  db.groupInvite.findUnique({ where: { code }, select: inviteSelect });

export const listActiveInvites = (db: Db, groupId: string, now: Date): Promise<GroupInvite[]> =>
  db.groupInvite.findMany({
    where: { groupId, revokedAt: null, expiresAt: { gt: now } },
    select: inviteSelect,
    orderBy: { createdAt: 'desc' },
  });

export const findInvite = (db: Db, groupId: string, id: string): Promise<GroupInvite | null> =>
  db.groupInvite.findFirst({ where: { id, groupId }, select: inviteSelect });

export const revokeInvite = async (db: Db, id: string, at: Date): Promise<void> => {
  await db.groupInvite.update({ where: { id }, data: { revokedAt: at } });
};

export const countInviteUse = async (db: Db, id: string): Promise<void> => {
  await db.groupInvite.update({ where: { id }, data: { useCount: { increment: 1 } } });
};
