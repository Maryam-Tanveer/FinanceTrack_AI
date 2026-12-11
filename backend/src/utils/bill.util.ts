import { TZDate } from '@date-fns/tz';
import { addMonths, addWeeks, addYears, differenceInCalendarDays, startOfDay } from 'date-fns';
import type { BillFrequency } from '../types/domain.types';

export type BillStatus = 'overdue' | 'due-soon' | 'upcoming';

/** The start of a calendar day (YYYY-MM-DD) in the timezone: how a bill's due date is stored. */
export const dueDateFromDay = (day: string, timezone: string): Date => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(new TZDate(year, month - 1, date, timezone).getTime());
};

/** The calendar day (YYYY-MM-DD) of a due date in the timezone. */
export const dayOfDueDate = (dueAt: Date, timezone: string): string => {
  const local = new TZDate(dueAt.getTime(), timezone);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`;
};

/**
 * The next due date after paying one period. Month ends are clamped by date-fns
 * (31 Jan → 28 Feb), and the bill then stays on the 28th: users can edit the date.
 */
export const advanceDueDate = (dueAt: Date, frequency: BillFrequency, timezone: string): Date => {
  const local = startOfDay(new TZDate(dueAt.getTime(), timezone));
  const next =
    frequency === 'WEEKLY'
      ? addWeeks(local, 1)
      : frequency === 'MONTHLY'
        ? addMonths(local, 1)
        : addYears(local, 1);
  return new Date(next.getTime());
};

export const billStatus = (
  bill: { nextDueAt: Date; remindDaysBefore: number },
  today: TZDate,
): { daysUntilDue: number; status: BillStatus } => {
  const due = new TZDate(bill.nextDueAt.getTime(), today.timeZone ?? 'UTC');
  const daysUntilDue = differenceInCalendarDays(due, today);
  const status: BillStatus =
    daysUntilDue < 0 ? 'overdue' : daysUntilDue <= bill.remindDaysBefore ? 'due-soon' : 'upcoming';
  return { daysUntilDue, status };
};

const PER_MONTH: Record<BillFrequency, number> = { WEEKLY: 52 / 12, MONTHLY: 1, YEARLY: 1 / 12 };

/** Average monthly cost of a bill, in minor units. */
export const monthlyCost = (bill: { amount: number; frequency: BillFrequency }): number =>
  Math.round(bill.amount * PER_MONTH[bill.frequency]);
