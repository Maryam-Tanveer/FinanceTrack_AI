import type { Reminder } from '../types/domain.types';
import { isoOrNull } from './common.presenter';

export const presentReminder = ({ userId: _userId, ...reminder }: Reminder) => ({
  ...reminder,
  dueAt: reminder.dueAt.toISOString(),
  sentAt: isoOrNull(reminder.sentAt),
  createdAt: reminder.createdAt.toISOString(),
});
