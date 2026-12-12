import { DEFAULT_CURRENCY } from '../config/constants';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  countInviteUse,
  countMemberActivity,
  createExpense as insertExpense,
  createGroupWithOwner,
  createInvite as insertInvite,
  createMember,
  createSettlement as insertSettlement,
  deleteExpense as removeExpense,
  deleteGroup as removeGroup,
  deleteMember,
  deleteSettlement as removeSettlement,
  type ExpenseData,
  type StoredShare,
  findActiveMembership,
  findExpense,
  findGroup,
  findInvite,
  findInviteByCode,
  findSettlement,
  listActiveInvites,
  listExpenses,
  listGroupsForUser,
  listMembers,
  listOwnedMemberships,
  listSettlements,
  replaceExpense,
  revokeInvite as markInviteRevoked,
  sumGroupMoney,
  touchGroup,
  updateGroup as saveGroup,
  updateMember,
} from '../models/group.model';
import { findUserSettings } from '../models/user-settings.model';
import { findUserProfile } from '../models/user.model';
import type {
  Group,
  GroupExpense,
  GroupInvite,
  GroupMember,
  GroupRole,
  GroupSettlement,
  SplitMethod,
} from '../types/domain.types';
import { randomToken } from '../utils/crypto.util';
import {
  type BalanceInputs,
  memberBalances,
  simplifyDebts,
  type SplitPart,
  splitExpense,
  type Transfer,
} from '../utils/split.util';

/** How long an invite link works. */
const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
/** The activity list shows this many of the latest expenses and payments. */
export const ACTIVITY_LIMIT = 200;

const MANAGERS: readonly GroupRole[] = ['OWNER', 'ADMIN'];
const isManager = (member: GroupMember) => MANAGERS.includes(member.role);

interface Membership {
  group: Group;
  me: GroupMember;
}

/** The group, if the user is an active member of it. Anyone else gets "not found", never "forbidden". */
const requireMembership = async (db: Db, userId: string, groupId: string): Promise<Membership> => {
  const [group, me] = await Promise.all([findGroup(db, groupId), findActiveMembership(db, groupId, userId)]);
  if (!group || !me) throw new NotFoundError('Group');
  return { group, me };
};

const requireManager = (me: GroupMember, action: string) => {
  if (!isManager(me)) throw new ForbiddenError(`Only the group's owner or an admin can ${action}.`);
};

const requireActiveGroup = (group: Group) => {
  if (group.archivedAt) throw new ConflictError('This group is archived. Restore it to make changes.');
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const assertNameFree = (members: readonly GroupMember[], name: string, exceptId?: string) => {
  if (
    members.some((member) => !member.leftAt && member.id !== exceptId && sameName(member.displayName, name))
  ) {
    throw new ConflictError(`Someone in this group is already called "${name}".`);
  }
};

// ── Reading ─────────────────────────────────────────────────────────────────

export interface MemberView extends GroupMember {
  balance: number;
}

export interface GroupDetail {
  group: Group;
  me: GroupMember;
  members: MemberView[];
  /** The fewest payments that would settle everyone. */
  transfers: Transfer[];
  /** All expenses together, for "Rs 45,000 spent in this group". */
  totalSpent: number;
  invites: GroupInvite[];
}

/** Balances from the money sums, plus everything spent in the group. */
const balancesFrom = (members: readonly GroupMember[], inputs: BalanceInputs) => ({
  balances: memberBalances(
    members.map((member) => member.id),
    inputs,
  ),
  totalSpent: [...inputs.paid.values()].reduce((sum, amount) => sum + amount, 0),
});

export interface GroupSummary {
  group: Group;
  myRole: GroupRole;
  myBalance: number;
  memberCount: number;
}

/** The user's groups with what they owe or are owed in each. */
export const listGroups = async (
  db: Db,
  userId: string,
  options: { includeArchived: boolean },
): Promise<GroupSummary[]> => {
  const groups = await listGroupsForUser(db, userId, options);
  return Promise.all(
    groups.map(async (group) => {
      const [members, inputs] = await Promise.all([listMembers(db, group.id), sumGroupMoney(db, group.id)]);
      const me = members.find((member) => member.userId === userId && !member.leftAt);
      const { balances } = balancesFrom(members, inputs);
      return {
        group,
        myRole: me?.role ?? 'MEMBER',
        myBalance: me ? (balances.get(me.id) ?? 0) : 0,
        memberCount: members.filter((member) => !member.leftAt).length,
      };
    }),
  );
};

/**
 * The group as its member sees it. Every read runs at once (one round trip to the database),
 * and the membership check uses the same results.
 */
export const getGroup = async (db: Db, userId: string, groupId: string): Promise<GroupDetail> => {
  const [group, members, invites, inputs] = await Promise.all([
    findGroup(db, groupId),
    listMembers(db, groupId),
    listActiveInvites(db, groupId, new Date()),
    sumGroupMoney(db, groupId),
  ]);
  const me = members.find((member) => member.userId === userId && !member.leftAt);
  if (!group || !me) throw new NotFoundError('Group');
  const { balances, totalSpent } = balancesFrom(members, inputs);
  return {
    group,
    me,
    // Former members stay listed while something is still owed to or by them.
    members: members
      .map((member) => ({ ...member, balance: balances.get(member.id) ?? 0 }))
      .filter((member) => !member.leftAt || member.balance !== 0),
    transfers: simplifyDebts(balances),
    totalSpent,
    invites,
  };
};

/** After a change: marks the group as active (for the list's order) while reading it back. */
const touchAndGet = async (db: Db, userId: string, groupId: string): Promise<GroupDetail> => {
  const [, detail] = await Promise.all([touchGroup(db, groupId), getGroup(db, userId, groupId)]);
  return detail;
};

export type ActivityItem =
  { kind: 'expense'; expense: GroupExpense } | { kind: 'settlement'; settlement: GroupSettlement };

const occurredAt = (item: ActivityItem) =>
  (item.kind === 'expense' ? item.expense.occurredAt : item.settlement.occurredAt).getTime();

/** Expenses and payments together, newest first. */
export const getActivity = async (
  db: Db,
  userId: string,
  groupId: string,
): Promise<{ me: GroupMember; items: ActivityItem[] }> => {
  const { me } = await requireMembership(db, userId, groupId);
  const [expenses, settlements] = await Promise.all([
    listExpenses(db, groupId, ACTIVITY_LIMIT),
    listSettlements(db, groupId, ACTIVITY_LIMIT),
  ]);
  const items = [
    ...expenses.map((expense): ActivityItem => ({ kind: 'expense', expense })),
    ...settlements.map((settlement): ActivityItem => ({ kind: 'settlement', settlement })),
  ]
    .sort((a, b) => occurredAt(b) - occurredAt(a))
    .slice(0, ACTIVITY_LIMIT);
  return { me, items };
};

// ── Groups ──────────────────────────────────────────────────────────────────

const displayNameOf = async (db: Db, userId: string) => (await findUserProfile(db, userId))?.name ?? 'Me';

export const createGroup = async (
  db: Db,
  userId: string,
  input: { name: string; description?: string | null; currency?: string },
): Promise<GroupDetail> => {
  const [settings, displayName] = await Promise.all([
    findUserSettings(db, userId),
    displayNameOf(db, userId),
  ]);
  const group = await createGroupWithOwner(
    db,
    userId,
    {
      name: input.name,
      description: input.description ?? null,
      currency: input.currency ?? settings?.currency ?? DEFAULT_CURRENCY,
    },
    displayName,
  );
  return getGroup(db, userId, group.id);
};

export const updateGroup = async (
  db: Db,
  userId: string,
  groupId: string,
  { archived, ...changes }: { name?: string; description?: string | null; archived?: boolean },
): Promise<GroupDetail> => {
  const { group, me } = await requireMembership(db, userId, groupId);
  requireManager(me, 'change the group');
  await saveGroup(db, groupId, {
    ...changes,
    ...(archived === undefined ? {} : { archivedAt: archived ? (group.archivedAt ?? new Date()) : null }),
  });
  return getGroup(db, userId, groupId);
};

/** Only the owner can delete a group, and only once nobody owes anybody (otherwise: archive). */
export const deleteGroup = async (db: Db, userId: string, groupId: string): Promise<void> => {
  const { me, transfers } = await getGroup(db, userId, groupId);
  if (me.role !== 'OWNER') throw new ForbiddenError('Only the owner can delete the group.');
  if (transfers.length) {
    throw new ConflictError('Some people still owe money. Settle up first, or archive the group instead.');
  }
  await removeGroup(db, groupId);
};

// ── Members ─────────────────────────────────────────────────────────────────

/** Adds someone by name; they can claim their place later through an invite link. */
export const addMember = async (
  db: Db,
  userId: string,
  groupId: string,
  { displayName }: { displayName: string },
): Promise<GroupDetail> => {
  const { group, members } = await getGroup(db, userId, groupId);
  requireActiveGroup(group);
  assertNameFree(members, displayName);
  await createMember(db, groupId, { displayName });
  return touchAndGet(db, userId, groupId);
};

/** The group with all its members (former ones too), read together; non-members get "not found". */
const loadMembers = async (db: Db, userId: string, groupId: string) => {
  const [group, members] = await Promise.all([findGroup(db, groupId), listMembers(db, groupId)]);
  const me = members.find((member) => member.userId === userId && !member.leftAt);
  if (!group || !me) throw new NotFoundError('Group');
  return { group, me, members };
};

const invalid = (path: string, message: string) => new ValidationError(message, [{ path, message }]);

/** A current member of the group (not one who has left). */
const activeMemberIn = (members: readonly GroupMember[], memberId: string, path: string) => {
  const member = members.find((item) => item.id === memberId);
  if (!member || member.leftAt) throw invalid(path, 'Choose someone who is in the group.');
  return member;
};

export const updateMemberDetails = async (
  db: Db,
  userId: string,
  groupId: string,
  memberId: string,
  { displayName, role }: { displayName?: string; role?: GroupRole },
): Promise<GroupDetail> => {
  const { me, members } = await loadMembers(db, userId, groupId);
  const member = members.find((item) => item.id === memberId && !item.leftAt);
  if (!member) throw new NotFoundError('Member');

  if (displayName !== undefined) {
    // Anyone can fix a name that isn't attached to an account, or their own; others need a manager.
    if (member.userId && member.id !== me.id) requireManager(me, 'rename someone else');
    assertNameFree(members, displayName, member.id);
  }
  const updates = [updateMember(db, member.id, { displayName, role })];
  if (role !== undefined && role !== member.role) {
    if (me.role !== 'OWNER') throw new ForbiddenError('Only the owner can change roles.');
    if (!member.userId) throw new ConflictError('Only someone with an account can be an admin or the owner.');
    if (member.id === me.id) throw new ConflictError('Make someone else the owner first.');
    // Handing over ownership: the current owner becomes an admin.
    if (role === 'OWNER') updates.push(updateMember(db, me.id, { role: 'ADMIN' }));
  }
  await Promise.all(updates);
  return getGroup(db, userId, groupId);
};

/** Removes someone who owes nothing and is owed nothing. With past expenses, their name stays on them. */
export const removeMember = async (
  db: Db,
  userId: string,
  groupId: string,
  memberId: string,
): Promise<void> => {
  const { me, members } = await getGroup(db, userId, groupId);
  const member = members.find((item) => item.id === memberId && !item.leftAt);
  if (!member) throw new NotFoundError('Member');
  if (member.id !== me.id) requireManager(me, 'remove people');
  if (member.role === 'OWNER') {
    throw new ConflictError("The owner can't leave. Make someone else the owner first.");
  }
  if (member.balance !== 0) {
    throw new ConflictError(`${member.displayName} still owes or is owed money. Settle up first.`);
  }
  const hasHistory = (await countMemberActivity(db, member.id)) > 0;
  await Promise.all([
    hasHistory ? updateMember(db, member.id, { leftAt: new Date() }) : deleteMember(db, member.id),
    touchGroup(db, groupId),
  ]);
};

// ── Expenses ────────────────────────────────────────────────────────────────

export interface ExpenseInput {
  description: string;
  amount: number;
  paidByMemberId: string;
  occurredAt?: Date;
  splitMethod: SplitMethod;
  split: SplitPart[];
}

/** Checks who paid and who shares it, and works out each share; no database needed. */
const prepareExpense = (
  members: readonly GroupMember[],
  input: ExpenseInput,
): { data: ExpenseData; shares: StoredShare[] } => {
  activeMemberIn(members, input.paidByMemberId, 'paidByMemberId');
  for (const part of input.split) activeMemberIn(members, part.memberId, 'split');
  const result = splitExpense(input.amount, input.splitMethod, input.split);
  if (!result.ok) throw invalid('split', result.message);
  return {
    data: {
      description: input.description,
      amount: input.amount,
      paidByMemberId: input.paidByMemberId,
      splitMethod: input.splitMethod,
      occurredAt: input.occurredAt ?? new Date(),
    },
    shares: result.shares.map((share) => ({
      ...share,
      value:
        input.splitMethod === 'EQUAL'
          ? null
          : (input.split.find((part) => part.memberId === share.memberId)?.value ?? null),
    })),
  };
};

export const addExpense = async (
  db: Db,
  userId: string,
  groupId: string,
  input: ExpenseInput,
): Promise<GroupExpense> => {
  const { group, members } = await loadMembers(db, userId, groupId);
  requireActiveGroup(group);
  const { data, shares } = prepareExpense(members, input);
  const [expense] = await Promise.all([
    insertExpense(db, groupId, userId, data, shares),
    touchGroup(db, groupId),
  ]);
  return expense;
};

/** Whoever entered it, or an owner or admin, can change or delete it. */
export const canEditRecord = (me: GroupMember, createdById: string | null) =>
  (createdById !== null && createdById === me.userId) || isManager(me);

const requireCanEdit = (me: GroupMember, createdById: string | null, what: string) => {
  if (!canEditRecord(me, createdById)) {
    throw new ForbiddenError(`Only whoever added this ${what}, or an owner or admin, can change it.`);
  }
};

export const updateExpense = async (
  db: Db,
  userId: string,
  groupId: string,
  expenseId: string,
  input: ExpenseInput,
): Promise<GroupExpense> => {
  const [{ group, me, members }, expense] = await Promise.all([
    loadMembers(db, userId, groupId),
    findExpense(db, groupId, expenseId),
  ]);
  requireActiveGroup(group);
  if (!expense) throw new NotFoundError('Expense');
  requireCanEdit(me, expense.createdById, 'expense');
  const { data, shares } = prepareExpense(members, {
    ...input,
    occurredAt: input.occurredAt ?? expense.occurredAt,
  });
  return replaceExpense(db, expense.id, data, shares);
};

export const deleteExpense = async (
  db: Db,
  userId: string,
  groupId: string,
  expenseId: string,
): Promise<void> => {
  const [{ me }, expense] = await Promise.all([
    requireMembership(db, userId, groupId),
    findExpense(db, groupId, expenseId),
  ]);
  if (!expense) throw new NotFoundError('Expense');
  requireCanEdit(me, expense.createdById, 'expense');
  await removeExpense(db, expense.id, new Date());
};

// ── Settlements ─────────────────────────────────────────────────────────────

/** "Ali paid Sara Rs 2,000": money that changed hands to settle what was owed. */
export const addSettlement = async (
  db: Db,
  userId: string,
  groupId: string,
  input: {
    fromMemberId: string;
    toMemberId: string;
    amount: number;
    note?: string | null;
    occurredAt?: Date;
  },
): Promise<GroupSettlement> => {
  const { group, members } = await loadMembers(db, userId, groupId);
  requireActiveGroup(group);
  if (input.fromMemberId === input.toMemberId) throw invalid('toMemberId', 'Choose two different people.');
  activeMemberIn(members, input.fromMemberId, 'fromMemberId');
  // Paying back someone who has since left is still allowed: it settles what is owed to them.
  if (!members.some((member) => member.id === input.toMemberId)) {
    throw invalid('toMemberId', 'Choose someone in the group.');
  }
  const [settlement] = await Promise.all([
    insertSettlement(db, groupId, userId, {
      fromMemberId: input.fromMemberId,
      toMemberId: input.toMemberId,
      amount: input.amount,
      note: input.note ?? null,
      occurredAt: input.occurredAt ?? new Date(),
    }),
    touchGroup(db, groupId),
  ]);
  return settlement;
};

export const deleteSettlement = async (
  db: Db,
  userId: string,
  groupId: string,
  settlementId: string,
): Promise<void> => {
  const [{ me }, settlement] = await Promise.all([
    requireMembership(db, userId, groupId),
    findSettlement(db, groupId, settlementId),
  ]);
  if (!settlement) throw new NotFoundError('Payment');
  requireCanEdit(me, settlement.createdById, 'payment');
  await removeSettlement(db, settlement.id);
};

// ── Invites ─────────────────────────────────────────────────────────────────

export const createInvite = async (db: Db, userId: string, groupId: string): Promise<GroupInvite> => {
  const { group } = await requireMembership(db, userId, groupId);
  requireActiveGroup(group);
  return insertInvite(db, {
    groupId,
    code: randomToken(18),
    createdById: userId,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });
};

export const revokeInvite = async (
  db: Db,
  userId: string,
  groupId: string,
  inviteId: string,
): Promise<void> => {
  await requireMembership(db, userId, groupId);
  const invite = await findInvite(db, groupId, inviteId);
  if (!invite) throw new NotFoundError('Invite');
  if (!invite.revokedAt) await markInviteRevoked(db, invite.id, new Date());
};

const usableInvite = async (db: Db, code: string) => {
  const invite = await findInviteByCode(db, code);
  if (!invite || invite.revokedAt || invite.expiresAt.getTime() <= Date.now()) {
    throw new AppError(
      'INVITE_INVALID',
      'This invite link has expired or was turned off. Ask for a new one.',
      404,
    );
  }
  const group = await findGroup(db, invite.groupId);
  if (!group) throw new AppError('INVITE_INVALID', 'This group no longer exists.', 404);
  return { invite, group };
};

export interface InvitePreview {
  group: Group;
  memberCount: number;
  /** Names added before they had an account, which the visitor can claim as themselves. */
  openPlaces: Pick<GroupMember, 'id' | 'displayName'>[];
  alreadyMember: boolean;
}

/** What someone opening an invite link sees before joining. */
export const previewInvite = async (db: Db, userId: string, code: string): Promise<InvitePreview> => {
  const { group } = await usableInvite(db, code);
  const members = (await listMembers(db, group.id)).filter((member) => !member.leftAt);
  return {
    group,
    memberCount: members.length,
    openPlaces: members
      .filter((member) => !member.userId)
      .map(({ id, displayName }) => ({ id, displayName })),
    alreadyMember: members.some((member) => member.userId === userId),
  };
};

/** A name nobody in the group uses yet: "Ali", else "Ali 2", "Ali 3"… */
const freeName = (members: readonly GroupMember[], name: string) => {
  const taken = (candidate: string) =>
    members.some((member) => !member.leftAt && sameName(member.displayName, candidate));
  let candidate = name;
  for (let index = 2; taken(candidate); index += 1) candidate = `${name} ${index}`;
  return candidate;
};

/** Joins through an invite, either taking an open place ("I'm Ali") or as someone new. */
export const acceptInvite = async (
  db: Db,
  userId: string,
  code: string,
  { memberId }: { memberId?: string },
): Promise<GroupDetail> => {
  const { invite, group } = await usableInvite(db, code);
  if (await findActiveMembership(db, group.id, userId)) return getGroup(db, userId, group.id);
  const members = await listMembers(db, group.id);
  if (memberId) {
    const place = members.find((member) => member.id === memberId && !member.leftAt);
    if (!place || place.userId) {
      throw new ConflictError('Someone has already taken that place. Join as someone new instead.');
    }
    await updateMember(db, place.id, { userId });
  } else {
    // Someone who left and comes back gets their old place again.
    const former = members.find((member) => member.userId === userId);
    if (former) {
      await updateMember(db, former.id, { leftAt: null, role: 'MEMBER' });
    } else {
      await createMember(db, group.id, {
        userId,
        displayName: freeName(members, await displayNameOf(db, userId)),
      });
    }
  }
  await countInviteUse(db, invite.id);
  return touchAndGet(db, userId, group.id);
};

// ── Account deletion ────────────────────────────────────────────────────────

/**
 * Before a user's account is deleted, each group they own goes to the next admin (or the
 * longest-standing member with an account). A group with nobody else who has an account is
 * deleted with them. Their own places stay as plain names, so shared history still adds up.
 */
export const handOverGroups = async (db: Db, userId: string): Promise<void> => {
  for (const ownership of await listOwnedMemberships(db, userId)) {
    const others = (await listMembers(db, ownership.groupId)).filter(
      (member) => member.userId && member.userId !== userId && !member.leftAt,
    );
    const successor = others.find((member) => member.role === 'ADMIN') ?? others[0];
    if (successor) {
      await updateMember(db, successor.id, { role: 'OWNER' });
      await updateMember(db, ownership.id, { role: 'MEMBER' });
    } else {
      await removeGroup(db, ownership.groupId);
    }
  }
};
