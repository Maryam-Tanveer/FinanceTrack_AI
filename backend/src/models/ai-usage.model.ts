import type { Db } from '../lib/prisma';

const isUniqueViolation = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';

/**
 * Counts one AI request for the user on `day` (a calendar date, stored as a date) and returns
 * the day's total including this one. The increment is atomic, so parallel requests can't both
 * slip under the limit.
 */
export const countAiRequest = async (db: Db, userId: string, day: Date): Promise<number> => {
  const upsert = () =>
    db.aiUsage.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day, requests: 1 },
      update: { requests: { increment: 1 } },
      select: { requests: true },
    });
  try {
    return (await upsert()).requests;
  } catch (error) {
    // Two first requests of the day can race to create the row; the loser just increments it.
    if (!isUniqueViolation(error)) throw error;
    return (await upsert()).requests;
  }
};
