import type { Db } from '../lib/prisma';

export interface TelegramLinkRecord {
  id: string;
  userId: string;
  telegramUserId: string;
  chatId: string;
  username: string | null;
  firstName: string | null;
  linkedAt: Date;
  lastSeenAt: Date | null;
}

export const findLinkByUser = (db: Db, userId: string): Promise<TelegramLinkRecord | null> =>
  db.telegramLink.findUnique({ where: { userId } });

export const findLinkByTelegramUser = (db: Db, telegramUserId: string): Promise<TelegramLinkRecord | null> =>
  db.telegramLink.findUnique({ where: { telegramUserId } });

export const deleteLinkByUser = async (db: Db, userId: string): Promise<boolean> =>
  (await db.telegramLink.deleteMany({ where: { userId } })).count > 0;

export const touchLink = async (db: Db, id: string, chatId: string): Promise<void> => {
  await db.telegramLink.update({ where: { id }, data: { lastSeenAt: new Date(), chatId } });
};

export const createLinkCode = async (
  db: Db,
  userId: string,
  codeHash: string,
  expiresAt: Date,
): Promise<void> => {
  // Only the newest code works: older unused ones are removed.
  await db.$transaction([
    db.telegramLinkCode.deleteMany({ where: { userId, usedAt: null } }),
    db.telegramLinkCode.create({ data: { userId, codeHash, expiresAt } }),
  ]);
};

/**
 * Uses a link code and links the Telegram account, in one database transaction. Marking the
 * code used only succeeds once, so the same code can't link twice. Returns the linked user id,
 * or null when the code is unknown, expired or already used.
 */
export const redeemLinkCode = async (
  db: Db,
  codeHash: string,
  telegram: { telegramUserId: string; chatId: string; username: string | null; firstName: string | null },
): Promise<string | null> =>
  db.$transaction(async (tx) => {
    const code = await tx.telegramLinkCode.findUnique({ where: { codeHash } });
    if (!code || code.usedAt || code.expiresAt.getTime() < Date.now()) return null;
    const claimed = await tx.telegramLinkCode.updateMany({
      where: { id: code.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return null;
    await tx.telegramLink.upsert({
      where: { userId: code.userId },
      create: { userId: code.userId, ...telegram },
      update: { ...telegram, linkedAt: new Date(), lastSeenAt: null },
    });
    return code.userId;
  });
