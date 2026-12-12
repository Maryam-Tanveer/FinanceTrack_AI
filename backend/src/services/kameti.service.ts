import { DEFAULT_CURRENCY } from '../config/constants';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  confirmPayment as markPaymentConfirmed,
  countInviteUse,
  createInvite as insertInvite,
  createKametiWithOrganizer,
  createMember,
  createPayment,
  deleteKameti as removeKameti,
  deleteMember,
  deletePayment as removePayment,
  findInvite,
  findInviteByCode,
  findKameti,
  findPayment,
  type KametiData,
  listActiveInvites,
  listKametisForUser,
  listMembers,
  listOrganizerPlaces,
  listPayments,
  revokeInvite as markInviteRevoked,
  saveTurns,
  touchKameti,
  updateKameti as saveKameti,
  updateMember,
} from '../models/kameti.model';
import { findUserSettings } from '../models/user-settings.model';
import { findUserProfile } from '../models/user.model';
import type {
  Kameti,
  KametiFrequency,
  KametiInvite,
  KametiMember,
  KametiPayment,
  KametiRole,
} from '../types/domain.types';
import { randomToken } from '../utils/crypto.util';
import {
  checkPayoutOrder,
  currentRound,
  memberPosition,
  numberTurns,
  potSize,
  roundDueDate,
  type RoundState,
  roundStates,
} from '../utils/kameti.util';

/** How long an invite link works. */
const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
/** Every member takes the pot once, so this is also the most rounds a kameti can have. */
export const MAX_MEMBERS = 50;

const isOrganizer = (member: KametiMember) => member.role === 'ORGANIZER';

const requireOrganizer = (me: KametiMember, action: string) => {
  if (!isOrganizer(me)) throw new ForbiddenError(`Only the organizer can ${action}.`);
};

const requireActive = (kameti: Kameti) => {
  if (kameti.status === 'CANCELLED') throw new ConflictError('This kameti was cancelled. Restore it first.');
  if (kameti.status === 'COMPLETED') throw new ConflictError('This kameti has finished.');
};

/** Once money has moved, the people, amount and dates are fixed: every pot depends on them. */
const isStarted = (members: readonly KametiMember[], payments: readonly KametiPayment[]) =>
  payments.length > 0 || members.some((member) => member.payoutReceivedAt);

const requireNotStarted = (started: boolean, what: string) => {
  if (started) throw new ConflictError(`The kameti has started, so ${what} can't change any more.`);
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const assertNameFree = (members: readonly KametiMember[], name: string, exceptId?: string) => {
  if (members.some((member) => member.id !== exceptId && sameName(member.displayName, name))) {
    throw new ConflictError(`Someone in this kameti is already called "${name}".`);
  }
};

const invalid = (path: string, message: string) => new ValidationError(message, [{ path, message }]);

interface Loaded {
  kameti: Kameti;
  me: KametiMember;
  members: KametiMember[];
  payments: KametiPayment[];
  started: boolean;
}

/** The kameti with its members and payments, read together; anyone not in it gets "not found". */
const load = async (db: Db, userId: string, kametiId: string): Promise<Loaded> => {
  const [kameti, members, payments] = await Promise.all([
    findKameti(db, kametiId),
    listMembers(db, kametiId),
    listPayments(db, kametiId),
  ]);
  const me = members.find((member) => member.userId === userId);
  if (!kameti || !me) throw new NotFoundError('Kameti');
  return { kameti, me, members, payments, started: isStarted(members, payments) };
};

// ── Reading ─────────────────────────────────────────────────────────────────

export interface KametiMemberView extends KametiMember {
  paidIn: number;
  takenOut: number;
}

export interface KametiDetail {
  kameti: Kameti;
  me: KametiMember;
  members: KametiMemberView[];
  rounds: RoundState[];
  payments: KametiPayment[];
  invites: KametiInvite[];
  started: boolean;
  pot: number;
}

const detailFrom = (
  { kameti, me, members, payments, started }: Loaded,
  invites: KametiInvite[],
): KametiDetail => {
  const pot = potSize(kameti.contributionAmount, members.length);
  return {
    kameti,
    me,
    members: members.map((member) => ({ ...member, ...memberPosition(member, payments, pot) })),
    rounds: roundStates(kameti, members, payments),
    payments,
    // Only the organizer hands out invite links.
    invites: isOrganizer(me) ? invites : [],
    started,
    pot,
  };
};

export const getKameti = async (db: Db, userId: string, kametiId: string): Promise<KametiDetail> => {
  const [loaded, invites] = await Promise.all([
    load(db, userId, kametiId),
    listActiveInvites(db, kametiId, new Date()),
  ]);
  return detailFrom(loaded, invites);
};

export interface KametiSummary {
  kameti: Kameti;
  myRole: KametiRole;
  memberCount: number;
  pot: number;
  myTurn: number;
  myTurnDate: string;
  myPayoutReceived: boolean;
  /** Due date of the round in progress, while the kameti is running. */
  nextDueDate: string | null;
  /** Whether my money for the round in progress is in: confirmed, waiting for the organizer, or not yet. */
  myPaymentStatus: 'PAID' | 'PENDING' | 'UNPAID' | null;
}

/** The user's kametis, with their turn and whether they have paid for the round in progress. */
export const listKametis = async (db: Db, userId: string): Promise<KametiSummary[]> => {
  const kametis = await listKametisForUser(db, userId);
  return Promise.all(
    kametis.map(async (kameti) => {
      const [members, payments] = await Promise.all([
        listMembers(db, kameti.id),
        listPayments(db, kameti.id),
      ]);
      const me = members.find((member) => member.userId === userId);
      const running = kameti.status === 'ACTIVE' && kameti.currentRound <= members.length;
      const myPayment = payments.find(
        (payment) => payment.memberId === me?.id && payment.round === kameti.currentRound,
      );
      return {
        kameti,
        myRole: me?.role ?? 'MEMBER',
        memberCount: members.length,
        pot: potSize(kameti.contributionAmount, members.length),
        myTurn: me?.payoutRound ?? 0,
        myTurnDate: roundDueDate(kameti.startDate, kameti.frequency, me?.payoutRound ?? 1),
        myPayoutReceived: Boolean(me?.payoutReceivedAt),
        nextDueDate: running ? roundDueDate(kameti.startDate, kameti.frequency, kameti.currentRound) : null,
        myPaymentStatus: running
          ? myPayment
            ? myPayment.confirmedAt
              ? 'PAID'
              : 'PENDING'
            : 'UNPAID'
          : null,
      };
    }),
  );
};

// ── Kametis ─────────────────────────────────────────────────────────────────

const displayNameOf = async (db: Db, userId: string) => (await findUserProfile(db, userId))?.name ?? 'Me';

/** Marks the kameti as changed (for the list's order) while reading it back. */
const touchAndGet = async (db: Db, userId: string, kametiId: string): Promise<KametiDetail> => {
  const [, detail] = await Promise.all([touchKameti(db, kametiId), getKameti(db, userId, kametiId)]);
  return detail;
};

export const createKameti = async (
  db: Db,
  userId: string,
  input: Omit<KametiData, 'currency' | 'description'> & { description?: string | null; currency?: string },
): Promise<KametiDetail> => {
  const [settings, displayName] = await Promise.all([
    findUserSettings(db, userId),
    displayNameOf(db, userId),
  ]);
  const kameti = await createKametiWithOrganizer(
    db,
    userId,
    {
      ...input,
      description: input.description ?? null,
      currency: input.currency ?? settings?.currency ?? DEFAULT_CURRENCY,
    },
    displayName,
  );
  return getKameti(db, userId, kameti.id);
};

export interface KametiChanges {
  name?: string;
  description?: string | null;
  contributionAmount?: number;
  frequency?: KametiFrequency;
  startDate?: string;
  /** True to cancel a running kameti, false to restore a cancelled one. */
  cancelled?: boolean;
}

export const updateKameti = async (
  db: Db,
  userId: string,
  kametiId: string,
  { cancelled, ...changes }: KametiChanges,
): Promise<KametiDetail> => {
  const { kameti, me, started } = await load(db, userId, kametiId);
  requireOrganizer(me, 'change the kameti');
  const { contributionAmount, frequency, startDate } = changes;
  const terms = [
    contributionAmount !== undefined && contributionAmount !== kameti.contributionAmount,
    frequency !== undefined && frequency !== kameti.frequency,
    startDate !== undefined && startDate !== kameti.startDate,
  ];
  if (terms.some(Boolean)) requireNotStarted(started, 'the amount and dates');
  let status = kameti.status;
  if (cancelled === true && kameti.status === 'ACTIVE') status = 'CANCELLED';
  if (cancelled === false && kameti.status === 'CANCELLED') status = 'ACTIVE';
  if (cancelled === true && kameti.status === 'COMPLETED')
    throw new ConflictError('This kameti has finished.');
  await saveKameti(db, kametiId, { ...changes, status });
  return getKameti(db, userId, kametiId);
};

/** The organizer can delete a kameti before it starts, or once it has finished or been cancelled. */
export const deleteKameti = async (db: Db, userId: string, kametiId: string): Promise<void> => {
  const { kameti, me, started } = await load(db, userId, kametiId);
  requireOrganizer(me, 'delete the kameti');
  if (started && kameti.status === 'ACTIVE') {
    throw new ConflictError('This kameti is running. Cancel it first if it has really stopped.');
  }
  await removeKameti(db, kametiId);
};

// ── Members and payout order ────────────────────────────────────────────────

/** Adds someone by name at the end of the payout order; they can claim the place with an invite. */
export const addMember = async (
  db: Db,
  userId: string,
  kametiId: string,
  { displayName }: { displayName: string },
): Promise<KametiDetail> => {
  const { kameti, me, members, started } = await load(db, userId, kametiId);
  requireOrganizer(me, 'add people');
  requireActive(kameti);
  requireNotStarted(started, 'the people in it');
  if (members.length >= MAX_MEMBERS)
    throw new ConflictError(`A kameti can have up to ${MAX_MEMBERS} people.`);
  assertNameFree(members, displayName);
  await Promise.all([
    createMember(db, kametiId, { displayName, payoutRound: members.length + 1 }),
    saveKameti(db, kametiId, { totalRounds: members.length + 1 }),
  ]);
  return getKameti(db, userId, kametiId);
};

export const renameMember = async (
  db: Db,
  userId: string,
  kametiId: string,
  memberId: string,
  { displayName }: { displayName: string },
): Promise<KametiDetail> => {
  const { me, members } = await load(db, userId, kametiId);
  const member = members.find((item) => item.id === memberId);
  if (!member) throw new NotFoundError('Member');
  if (member.id !== me.id) requireOrganizer(me, 'rename someone else');
  assertNameFree(members, displayName, member.id);
  await updateMember(db, member.id, { displayName });
  return touchAndGet(db, userId, kametiId);
};

/** Before it starts, the organizer can remove people and anyone can leave; the turns close up. */
export const removeMember = async (
  db: Db,
  userId: string,
  kametiId: string,
  memberId: string,
): Promise<void> => {
  const { me, members, started } = await load(db, userId, kametiId);
  const member = members.find((item) => item.id === memberId);
  if (!member) throw new NotFoundError('Member');
  if (member.id !== me.id) requireOrganizer(me, 'remove people');
  if (isOrganizer(member)) throw new ConflictError("The organizer can't leave. Delete the kameti instead.");
  requireNotStarted(started, 'the people in it');
  const rest = members.filter((item) => item.id !== member.id);
  await deleteMember(db, member.id);
  await Promise.all([
    saveTurns(db, numberTurns(rest)),
    saveKameti(db, kametiId, { totalRounds: rest.length }),
  ]);
};

/** A new payout order (first to last). Turns already taken stay where they are. */
export const setPayoutOrder = async (
  db: Db,
  userId: string,
  kametiId: string,
  memberIds: string[],
): Promise<KametiDetail> => {
  const { kameti, me, members } = await load(db, userId, kametiId);
  requireOrganizer(me, 'change the payout order');
  requireActive(kameti);
  const check = checkPayoutOrder(members, memberIds);
  if (!check.ok) throw invalid('memberIds', check.message);
  await saveTurns(db, numberTurns(memberIds.map((id) => ({ id }))));
  return touchAndGet(db, userId, kametiId);
};

// ── Payments ────────────────────────────────────────────────────────────────

const requireRound = (members: readonly KametiMember[], round: number) => {
  if (members.length < 2) throw new ConflictError('Add at least one more person before collecting money.');
  if (round < 1 || round > members.length)
    throw invalid('round', `Choose a round from 1 to ${members.length}.`);
};

/**
 * Records one member's money for one round. The organizer's record counts straight away; a member
 * can only mark their own, which then waits for the organizer to confirm it.
 */
export const recordPayment = async (
  db: Db,
  userId: string,
  kametiId: string,
  input: { memberId: string; round: number; paidAt?: Date; note?: string | null },
): Promise<KametiDetail> => {
  const { kameti, me, members, payments } = await load(db, userId, kametiId);
  requireActive(kameti);
  requireRound(members, input.round);
  const member = members.find((item) => item.id === input.memberId);
  if (!member) throw invalid('memberId', 'Choose someone in the kameti.');
  if (member.id !== me.id) requireOrganizer(me, "record someone else's payment");
  if (payments.some((payment) => payment.memberId === member.id && payment.round === input.round)) {
    throw new ConflictError(`${member.displayName} has already paid for round ${input.round}.`);
  }
  const now = new Date();
  await createPayment(db, kametiId, {
    memberId: member.id,
    round: input.round,
    amount: kameti.contributionAmount,
    paidAt: input.paidAt ?? now,
    note: input.note ?? null,
    recordedById: userId,
    confirmedAt: isOrganizer(me) ? now : null,
  });
  return touchAndGet(db, userId, kametiId);
};

export const confirmPayment = async (
  db: Db,
  userId: string,
  kametiId: string,
  paymentId: string,
): Promise<KametiDetail> => {
  const [{ me }, payment] = await Promise.all([
    load(db, userId, kametiId),
    findPayment(db, kametiId, paymentId),
  ]);
  if (!payment) throw new NotFoundError('Payment');
  requireOrganizer(me, 'confirm payments');
  if (!payment.confirmedAt) await markPaymentConfirmed(db, payment.id, new Date());
  return touchAndGet(db, userId, kametiId);
};

/** The organizer can undo any payment; a member only their own that isn't confirmed yet. */
export const deletePayment = async (
  db: Db,
  userId: string,
  kametiId: string,
  paymentId: string,
): Promise<KametiDetail> => {
  const [{ kameti, me }, payment] = await Promise.all([
    load(db, userId, kametiId),
    findPayment(db, kametiId, paymentId),
  ]);
  if (!payment) throw new NotFoundError('Payment');
  requireActive(kameti);
  const ownPending = payment.memberId === me.id && !payment.confirmedAt;
  if (!ownPending) requireOrganizer(me, 'undo a confirmed payment');
  await removePayment(db, payment.id);
  return touchAndGet(db, userId, kametiId);
};

// ── Payouts ─────────────────────────────────────────────────────────────────

/** Marks a round's pot as handed over (or undoes it). The kameti finishes with the last one. */
export const setPayout = async (
  db: Db,
  userId: string,
  kametiId: string,
  round: number,
  { received }: { received: boolean },
): Promise<KametiDetail> => {
  const { kameti, me, members } = await load(db, userId, kametiId);
  requireOrganizer(me, 'hand over the pot');
  if (kameti.status === 'CANCELLED') throw new ConflictError('This kameti was cancelled. Restore it first.');
  requireRound(members, round);
  const recipient = members.find((member) => member.payoutRound === round);
  if (!recipient) throw new NotFoundError('Round');
  const payoutReceivedAt = received ? (recipient.payoutReceivedAt ?? new Date()) : null;
  const after = members.map((member) =>
    member.id === recipient.id ? { ...member, payoutReceivedAt } : member,
  );
  const next = currentRound(after);
  await Promise.all([
    updateMember(db, recipient.id, { payoutReceivedAt }),
    saveKameti(db, kametiId, {
      currentRound: Math.min(next, members.length),
      status: next > members.length ? 'COMPLETED' : 'ACTIVE',
    }),
  ]);
  return getKameti(db, userId, kametiId);
};

// ── Invites ─────────────────────────────────────────────────────────────────

export const createInvite = async (db: Db, userId: string, kametiId: string): Promise<KametiInvite> => {
  const { kameti, me } = await load(db, userId, kametiId);
  requireOrganizer(me, 'invite people');
  requireActive(kameti);
  return insertInvite(db, {
    kametiId,
    code: randomToken(18),
    createdById: userId,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });
};

export const revokeInvite = async (
  db: Db,
  userId: string,
  kametiId: string,
  inviteId: string,
): Promise<void> => {
  const [{ me }, invite] = await Promise.all([
    load(db, userId, kametiId),
    findInvite(db, kametiId, inviteId),
  ]);
  requireOrganizer(me, 'turn off invite links');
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
  const [kameti, members, payments] = await Promise.all([
    findKameti(db, invite.kametiId),
    listMembers(db, invite.kametiId),
    listPayments(db, invite.kametiId),
  ]);
  if (!kameti) throw new AppError('INVITE_INVALID', 'This kameti no longer exists.', 404);
  return { invite, kameti, members, started: isStarted(members, payments) };
};

export interface KametiInvitePreview {
  kameti: Kameti;
  memberCount: number;
  pot: number;
  /** Names added before they had an account, which the visitor can claim as themselves. */
  openPlaces: Pick<KametiMember, 'id' | 'displayName' | 'payoutRound'>[];
  /** Joining as someone new is only possible before the kameti starts. */
  canJoinAsNew: boolean;
  alreadyMember: boolean;
}

/** What someone opening an invite link sees before joining. */
export const previewInvite = async (db: Db, userId: string, code: string): Promise<KametiInvitePreview> => {
  const { kameti, members, started } = await usableInvite(db, code);
  return {
    kameti,
    memberCount: members.length,
    pot: potSize(kameti.contributionAmount, members.length),
    openPlaces: members
      .filter((member) => !member.userId)
      .map(({ id, displayName, payoutRound }) => ({ id, displayName, payoutRound })),
    canJoinAsNew: !started && kameti.status === 'ACTIVE' && members.length < MAX_MEMBERS,
    alreadyMember: members.some((member) => member.userId === userId),
  };
};

/** A name nobody in the kameti uses yet: "Ali", else "Ali 2", "Ali 3"… */
const freeName = (members: readonly KametiMember[], name: string) => {
  const taken = (candidate: string) => members.some((member) => sameName(member.displayName, candidate));
  let candidate = name;
  for (let index = 2; taken(candidate); index += 1) candidate = `${name} ${index}`;
  return candidate;
};

/** Joins through an invite: taking an open place ("I'm Ali"), or as someone new before it starts. */
export const acceptInvite = async (
  db: Db,
  userId: string,
  code: string,
  { memberId }: { memberId?: string },
): Promise<KametiDetail> => {
  const { invite, kameti, members, started } = await usableInvite(db, code);
  if (members.some((member) => member.userId === userId)) return getKameti(db, userId, kameti.id);
  if (memberId) {
    const place = members.find((member) => member.id === memberId);
    if (!place || place.userId) {
      throw new ConflictError('Someone has already taken that place. Ask the organizer for help.');
    }
    await updateMember(db, place.id, { userId });
  } else {
    requireActive(kameti);
    if (started) {
      throw new ConflictError('This kameti has started. Pick your name, or ask the organizer to add you.');
    }
    if (members.length >= MAX_MEMBERS)
      throw new ConflictError(`A kameti can have up to ${MAX_MEMBERS} people.`);
    await createMember(db, kameti.id, {
      userId,
      displayName: freeName(members, await displayNameOf(db, userId)),
      payoutRound: members.length + 1,
    });
    await saveKameti(db, kameti.id, { totalRounds: members.length + 1 });
  }
  await countInviteUse(db, invite.id);
  return touchAndGet(db, userId, kameti.id);
};

// ── Account deletion ────────────────────────────────────────────────────────

/**
 * Before a user's account is deleted, each kameti they organize goes to the next member with an
 * account. A kameti with nobody else who has an account is deleted with them. Their own places
 * stay as plain names (the database unlinks them), so every round still adds up.
 */
export const handOverKametis = async (db: Db, userId: string): Promise<void> => {
  for (const place of await listOrganizerPlaces(db, userId)) {
    const successor = (await listMembers(db, place.kametiId)).find(
      (member) => member.userId && member.userId !== userId,
    );
    if (successor) {
      await updateMember(db, successor.id, { role: 'ORGANIZER' });
      await updateMember(db, place.id, { role: 'MEMBER' });
    } else {
      await removeKameti(db, place.kametiId);
    }
  }
};
