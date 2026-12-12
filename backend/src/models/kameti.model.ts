import type { Kameti as KametiRow, KametiPayment as PaymentRow, Prisma } from '#prisma';
import type { Db } from '../lib/prisma';
import type {
  Kameti,
  KametiFrequency,
  KametiInvite,
  KametiMember,
  KametiPayment,
  KametiRole,
  KametiStatus,
} from '../types/domain.types';
import { fromDbAmount, toDbAmount } from '../utils/money.util';

/*
 * A kameti is shared, so nothing here is scoped by one user id. The kameti service checks that
 * the caller is a member of the kameti before calling any of these with its id.
 */

const toDay = (date: Date) => date.toISOString().slice(0, 10);
const fromDay = (day: string) => new Date(`${day}T00:00:00.000Z`);

const toKameti = (row: KametiRow): Kameti => ({
  id: row.id,
  name: row.name,
  description: row.description,
  currency: row.currency,
  contributionAmount: fromDbAmount(row.contributionAmount),
  frequency: row.frequency,
  totalRounds: row.totalRounds,
  currentRound: row.currentRound,
  startDate: toDay(row.startDate),
  status: row.status,
  createdById: row.createdById,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const memberSelect = {
  id: true,
  kametiId: true,
  userId: true,
  displayName: true,
  role: true,
  payoutRound: true,
  payoutReceivedAt: true,
  joinedAt: true,
} satisfies Prisma.KametiMemberSelect;

// ── Kametis ─────────────────────────────────────────────────────────────────

export const findKameti = async (db: Db, id: string): Promise<Kameti | null> => {
  const row = await db.kameti.findUnique({ where: { id } });
  return row ? toKameti(row) : null;
};

/** Kametis the user is in: running ones first, then most recently changed. */
export const listKametisForUser = async (db: Db, userId: string): Promise<Kameti[]> =>
  (
    await db.kameti.findMany({
      where: { members: { some: { userId } } },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    })
  ).map(toKameti);

export interface KametiData {
  name: string;
  description: string | null;
  currency: string;
  contributionAmount: number;
  frequency: KametiFrequency;
  startDate: string;
}

/** The kameti with its creator as the organizer, who takes the first turn until the order is set. */
export const createKametiWithOrganizer = async (
  db: Db,
  userId: string,
  data: KametiData,
  displayName: string,
): Promise<Kameti> =>
  toKameti(
    await db.kameti.create({
      data: {
        ...data,
        contributionAmount: toDbAmount(data.contributionAmount),
        startDate: fromDay(data.startDate),
        totalRounds: 1,
        createdById: userId,
        members: { create: { userId, displayName, role: 'ORGANIZER', payoutRound: 1 } },
      },
    }),
  );

export const updateKameti = async (
  db: Db,
  id: string,
  data: Partial<KametiData> & { status?: KametiStatus; currentRound?: number; totalRounds?: number },
): Promise<Kameti> => {
  const { contributionAmount, startDate, ...rest } = data;
  return toKameti(
    await db.kameti.update({
      where: { id },
      data: {
        ...rest,
        ...(contributionAmount === undefined ? {} : { contributionAmount: toDbAmount(contributionAmount) }),
        ...(startDate === undefined ? {} : { startDate: fromDay(startDate) }),
      },
    }),
  );
};

/** Marks the kameti as changed, so the list puts it first. */
export const touchKameti = async (db: Db, id: string): Promise<void> => {
  await db.kameti.update({ where: { id }, data: { updatedAt: new Date() } });
};

/** Deletes the kameti; members, payments, invites and its history go with it. */
export const deleteKameti = async (db: Db, id: string): Promise<void> => {
  await db.kameti.delete({ where: { id } });
};

// ── Members ─────────────────────────────────────────────────────────────────

/** Everyone in the kameti, in payout order. */
export const listMembers = (db: Db, kametiId: string): Promise<KametiMember[]> =>
  db.kametiMember.findMany({
    where: { kametiId },
    select: memberSelect,
    orderBy: [{ payoutRound: 'asc' }, { joinedAt: 'asc' }],
  });

export const createMember = (
  db: Db,
  kametiId: string,
  data: { displayName: string; payoutRound: number; userId?: string | null },
): Promise<KametiMember> => db.kametiMember.create({ data: { ...data, kametiId }, select: memberSelect });

export const updateMember = (
  db: Db,
  id: string,
  data: {
    displayName?: string;
    role?: KametiRole;
    userId?: string | null;
    payoutRound?: number;
    payoutReceivedAt?: Date | null;
  },
): Promise<KametiMember> => db.kametiMember.update({ where: { id }, data, select: memberSelect });

export const deleteMember = async (db: Db, id: string): Promise<void> => {
  await db.kametiMember.delete({ where: { id } });
};

/** Sets every member's turn at once, so the order never shows half-changed. */
export const saveTurns = async (db: Db, turns: ReadonlyMap<string, number>): Promise<void> => {
  await db.$transaction(
    [...turns].map(([id, payoutRound]) => db.kametiMember.update({ where: { id }, data: { payoutRound } })),
  );
};

/** Kametis the user organizes, for handing them over before the account is deleted. */
export const listOrganizerPlaces = (db: Db, userId: string): Promise<KametiMember[]> =>
  db.kametiMember.findMany({ where: { userId, role: 'ORGANIZER' }, select: memberSelect });

// ── Payments ────────────────────────────────────────────────────────────────

const toPayment = (row: PaymentRow): KametiPayment => ({ ...row, amount: fromDbAmount(row.amount) });

export const listPayments = async (db: Db, kametiId: string): Promise<KametiPayment[]> =>
  (
    await db.kametiPayment.findMany({
      where: { kametiId },
      orderBy: [{ round: 'asc' }, { paidAt: 'asc' }],
    })
  ).map(toPayment);

export const findPayment = async (db: Db, kametiId: string, id: string): Promise<KametiPayment | null> => {
  const row = await db.kametiPayment.findFirst({ where: { id, kametiId } });
  return row ? toPayment(row) : null;
};

export const createPayment = async (
  db: Db,
  kametiId: string,
  data: {
    memberId: string;
    round: number;
    amount: number;
    paidAt: Date;
    note: string | null;
    recordedById: string;
    confirmedAt: Date | null;
  },
): Promise<KametiPayment> =>
  toPayment(await db.kametiPayment.create({ data: { ...data, amount: toDbAmount(data.amount), kametiId } }));

export const confirmPayment = async (db: Db, id: string, at: Date): Promise<void> => {
  await db.kametiPayment.update({ where: { id }, data: { confirmedAt: at } });
};

export const deletePayment = async (db: Db, id: string): Promise<void> => {
  await db.kametiPayment.delete({ where: { id } });
};

export const countPayments = (db: Db, kametiId: string): Promise<number> =>
  db.kametiPayment.count({ where: { kametiId } });

// ── Invites ─────────────────────────────────────────────────────────────────

const inviteSelect = {
  id: true,
  kametiId: true,
  code: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
} satisfies Prisma.KametiInviteSelect;

export const createInvite = (
  db: Db,
  data: { kametiId: string; code: string; createdById: string; expiresAt: Date },
): Promise<KametiInvite> => db.kametiInvite.create({ data, select: inviteSelect });

export const findInviteByCode = (db: Db, code: string): Promise<KametiInvite | null> =>
  db.kametiInvite.findUnique({ where: { code }, select: inviteSelect });

export const findInvite = (db: Db, kametiId: string, id: string): Promise<KametiInvite | null> =>
  db.kametiInvite.findFirst({ where: { id, kametiId }, select: inviteSelect });

export const listActiveInvites = (db: Db, kametiId: string, now: Date): Promise<KametiInvite[]> =>
  db.kametiInvite.findMany({
    where: { kametiId, revokedAt: null, expiresAt: { gt: now } },
    select: inviteSelect,
    orderBy: { createdAt: 'desc' },
  });

export const revokeInvite = async (db: Db, id: string, at: Date): Promise<void> => {
  await db.kametiInvite.update({ where: { id }, data: { revokedAt: at } });
};

export const countInviteUse = async (db: Db, id: string): Promise<void> => {
  await db.kametiInvite.update({ where: { id }, data: { useCount: { increment: 1 } } });
};
