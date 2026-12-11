import { NotFoundError } from '../errors/app.error';
import type { Db } from '../lib/prisma';
import {
  createReminder as insertReminder,
  deleteReminder as removeReminder,
  findReminder,
  listReminders as findReminders,
  updateReminder as saveReminder,
} from '../models/reminder.model';
import type { Reminder } from '../types/domain.types';

const getOwnedReminder = async (db: Db, userId: string, id: string): Promise<Reminder> => {
  const reminder = await findReminder(db, userId, id);
  if (!reminder) throw new NotFoundError('Reminder');
  return reminder;
};

export const listReminders = (db: Db, userId: string, options: { includeSent: boolean }) =>
  findReminders(db, userId, options);

export const createReminder = (db: Db, userId: string, input: { text: string; dueAt: string }) =>
  insertReminder(db, userId, { text: input.text, dueAt: new Date(input.dueAt) });

/** Moving a reminder to a new time makes it pending again. */
export const updateReminder = async (
  db: Db,
  userId: string,
  id: string,
  changes: { text?: string; dueAt?: string },
): Promise<Reminder> => {
  await getOwnedReminder(db, userId, id);
  return saveReminder(db, id, {
    ...(changes.text === undefined ? {} : { text: changes.text }),
    ...(changes.dueAt === undefined ? {} : { dueAt: new Date(changes.dueAt), sentAt: null }),
  });
};

export const deleteReminder = async (db: Db, userId: string, id: string): Promise<void> => {
  await getOwnedReminder(db, userId, id);
  await removeReminder(db, id);
};
