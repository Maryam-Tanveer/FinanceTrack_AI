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
