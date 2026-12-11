import type { Prisma } from '#prisma';
import type { Db } from '../lib/prisma';

type Channel = 'WEB' | 'TELEGRAM';

/** Saves short-lived state (e.g. drafts waiting for "Save"), replacing any value under the same key. */
export const saveState = async (
  db: Db,
  userId: string,
  channel: Channel,
  key: string,
  data: Prisma.InputJsonValue,
  expiresAt: Date,
): Promise<void> => {
  await db.conversationState.upsert({
    where: { userId_channel_key: { userId, channel, key } },
    create: { userId, channel, key, data, expiresAt },
    update: { data, expiresAt },
  });
};

/**
 * Reads and removes the state. Only the request whose delete removes the row gets the data,
 * so a double tap on "Save" can't use it twice.
 */
export const takeState = async (db: Db, userId: string, channel: Channel, key: string): Promise<unknown> => {
  const row = await db.conversationState.findUnique({
    where: { userId_channel_key: { userId, channel, key } },
  });
  if (!row) return null;
  const { count } = await db.conversationState.deleteMany({ where: { id: row.id } });
  return count === 1 && row.expiresAt.getTime() > Date.now() ? row.data : null;
};

export const deleteState = async (db: Db, userId: string, channel: Channel, key: string): Promise<void> => {
  await db.conversationState.deleteMany({ where: { userId, channel, key } });
};

export const deleteExpiredStates = async (db: Db): Promise<number> =>
  (await db.conversationState.deleteMany({ where: { expiresAt: { lte: new Date() } } })).count;
