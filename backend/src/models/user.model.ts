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
