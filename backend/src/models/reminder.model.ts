import type { Db } from '../lib/prisma';
import type { Reminder } from '../types/domain.types';

export const listReminders = (
  db: Db,
  userId: string,
  { includeSent }: { includeSent: boolean },
): Promise<Reminder[]> =>
  db.reminder.findMany({
    where: { userId, ...(includeSent ? {} : { sentAt: null }) },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
  });

export const findReminder = (db: Db, userId: string, id: string): Promise<Reminder | null> =>
  db.reminder.findFirst({ where: { id, userId } });

export const createReminder = (
  db: Db,
  userId: string,
  input: { text: string; dueAt: Date },
): Promise<Reminder> => db.reminder.create({ data: { ...input, userId } });

export const updateReminder = (
  db: Db,
  id: string,
  input: { text?: string; dueAt?: Date; sentAt?: Date | null },
): Promise<Reminder> => db.reminder.update({ where: { id }, data: input });

export const deleteReminder = async (db: Db, id: string): Promise<void> => {
  await db.reminder.delete({ where: { id } });
};

/** Unsent reminders whose time has come, across all users (for the scheduled job), oldest first. */
export const findDueReminders = (db: Db, now: Date, limit: number): Promise<Reminder[]> =>
  db.reminder.findMany({
    where: { sentAt: null, dueAt: { lte: now } },
    orderBy: { dueAt: 'asc' },
    take: limit,
  });

export const markReminderSent = async (db: Db, userId: string, id: string, at: Date): Promise<void> => {
  await db.reminder.updateMany({ where: { id, userId, sentAt: null }, data: { sentAt: at } });
};
