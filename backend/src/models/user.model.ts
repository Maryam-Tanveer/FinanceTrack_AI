import type { Db } from '../lib/prisma';
import type { Prisma } from '#prisma';

const profileSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  image: true,
  createdAt: true,
  settings: true,
} satisfies Prisma.UserSelect;

export type UserProfileRecord = Prisma.UserGetPayload<{ select: typeof profileSelect }>;

export const findUserProfile = (db: Db, userId: string): Promise<UserProfileRecord | null> =>
  db.user.findUnique({ where: { id: userId }, select: profileSelect });

const recipientSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  settings: { select: { timezone: true, currency: true, emailDigest: true, emailReminders: true } },
  telegramLink: { select: { chatId: true } },
} satisfies Prisma.UserSelect;

export type RecipientRecord = Prisma.UserGetPayload<{ select: typeof recipientSelect }>;

/** Who a notification goes to and through which channels. */
export const findRecipient = (db: Db, userId: string): Promise<RecipientRecord | null> =>
  db.user.findUnique({ where: { id: userId }, select: recipientSelect });
