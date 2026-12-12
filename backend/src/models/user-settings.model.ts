import type { Db } from '../lib/prisma';
import type { Prisma, UserSettings } from '#prisma';

export type UserSettingsRecord = UserSettings;

export const findUserSettings = (
  db: Db | Prisma.TransactionClient,
  userId: string,
): Promise<UserSettings | null> => db.userSettings.findUnique({ where: { userId } });

export const createUserSettings = (
  db: Db | Prisma.TransactionClient,
  userId: string,
  data: Omit<Prisma.UserSettingsUncheckedCreateInput, 'userId'> = {},
): Promise<UserSettings> => db.userSettings.create({ data: { ...data, userId } });

export const updateUserSettings = (
  db: Db | Prisma.TransactionClient,
  userId: string,
  data: Omit<Prisma.UserSettingsUncheckedUpdateInput, 'userId'>,
): Promise<UserSettings> => db.userSettings.update({ where: { userId }, data });

/**
 * Users with the weekly summary on who haven't had one since `notSince`, across all users (for
 * the scheduled job). Whether it is Monday morning for each of them is decided afterwards.
 */
export const findDigestCandidates = (
  db: Db,
  notSince: Date,
  limit: number,
): Promise<{ userId: string; timezone: string; lastDigestAt: Date | null }[]> =>
  db.userSettings.findMany({
    where: { emailDigest: true, OR: [{ lastDigestAt: null }, { lastDigestAt: { lt: notSince } }] },
    select: { userId: true, timezone: true, lastDigestAt: true },
    orderBy: { userId: 'asc' },
    take: limit,
  });

export const markDigestSent = async (db: Db, userId: string, at: Date): Promise<void> => {
  await db.userSettings.update({ where: { userId }, data: { lastDigestAt: at } });
};
