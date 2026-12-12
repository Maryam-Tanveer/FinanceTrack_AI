import type { Db } from '../lib/prisma';

/** Housekeeping for the scheduled job: rows that have expired and are never read again. */
export const deleteExpiredRows = async (
  db: Db,
  now: Date,
): Promise<{ conversations: number; linkCodes: number; verifications: number }> => {
  const [conversations, linkCodes, verifications] = await Promise.all([
    db.conversationState.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.telegramLinkCode.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  return {
    conversations: conversations.count,
    linkCodes: linkCodes.count,
    verifications: verifications.count,
  };
};
