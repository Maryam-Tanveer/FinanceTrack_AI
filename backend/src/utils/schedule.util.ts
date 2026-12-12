import { TZDate } from '@date-fns/tz';
import { differenceInCalendarDays, startOfWeek, subDays } from 'date-fns';
import type { BillFrequency } from '../types/domain.types';
import { advanceDueDate } from './bill.util';

/**
 * Messages the scheduled job sends wait for this local hour, so nothing arrives at night.
 * Bills are also logged from this hour on their due day.
 */
export const MORNING_HOUR = 8;
const HOUR_MS = 60 * 60 * 1000;

/** Missed periods of an automatic bill are caught up, but never more than this in one run. */
export const MAX_CATCH_UP = 12;

const localTime = (now: Date, timezone: string) => new TZDate(now.getTime(), timezone);

/**
 * The latest due date whose morning has come. A due date is the start of a local day, so its
 * morning is MORNING_HOUR hours later (Pakistan has no daylight saving; elsewhere this can be an
 * hour off on the switch days, which is harmless).
 */
export const dueBefore = (now: Date): Date => new Date(now.getTime() - MORNING_HOUR * HOUR_MS);

/**
 * The due dates an automatic bill still has to log, oldest first, and the due date that follows
 * them. Each period is logged once; months the job missed are caught up (up to MAX_CATCH_UP).
 */
export const dueOccurrences = (
  bill: { nextDueAt: Date; frequency: BillFrequency },
  now: Date,
  timezone: string,
): { dates: Date[]; nextDueAt: Date } => {
  const dates: Date[] = [];
  let due = bill.nextDueAt;
  while (due.getTime() <= dueBefore(now).getTime() && dates.length < MAX_CATCH_UP) {
    dates.push(due);
    due = advanceDueDate(due, bill.frequency, timezone);
  }
  return { dates, nextDueAt: due };
};

/** Noon on the due day: when an automatically logged payment is dated, safely inside that day. */
export const loggedAt = (dueAt: Date): Date => new Date(dueAt.getTime() + 12 * HOUR_MS);

/** Calendar days from today (in the timezone) to the due date; negative when it has passed. */
export const daysUntil = (dueAt: Date, now: Date, timezone: string): number =>
  differenceInCalendarDays(localTime(dueAt, timezone), localTime(now, timezone));

/**
 * A bill's reminder goes out once per due date, on the morning `remindDaysBefore` days ahead
 * (or later that period if the job missed it), and never for a date that has already passed.
 */
export const isBillReminderDue = (
  bill: { nextDueAt: Date; remindDaysBefore: number; reminderSentAt: Date | null },
  now: Date,
  timezone: string,
): boolean => {
  if (bill.reminderSentAt) return false;
  if (localTime(now, timezone).getHours() < MORNING_HOUR) return false;
  const days = daysUntil(bill.nextDueAt, now, timezone);
  return days >= 0 && days <= bill.remindDaysBefore;
};

/** Monday from MORNING_HOUR on in the user's timezone, if no summary went out yet this week. */
export const isDigestDue = (
  { lastDigestAt }: { lastDigestAt: Date | null },
  now: Date,
  timezone: string,
): boolean => {
  const today = localTime(now, timezone);
  if (today.getDay() !== 1 || today.getHours() < MORNING_HOUR) return false;
  const weekStart = startOfWeek(today, { weekStartsOn: 1 });
  return !lastDigestAt || lastDigestAt.getTime() < weekStart.getTime();
};

/** A calendar date (YYYY-MM-DD) inside last week, in the timezone. */
export const dayLastWeek = (now: Date, timezone: string): string => {
  const date = subDays(localTime(now, timezone), 7);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
