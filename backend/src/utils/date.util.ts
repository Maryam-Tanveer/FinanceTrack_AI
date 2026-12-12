import { TZDate } from '@date-fns/tz';
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from 'date-fns';

export const PERIODS = ['day', 'week', 'month', 'year'] as const;
export type Period = (typeof PERIODS)[number];

/** A half-open time range: `from` is included, `to` is not. */
export interface DateRange {
  from: Date;
  to: Date;
}

/** Weeks start on Monday, as is usual in Pakistan. */
const WEEK_STARTS_ON = 1;

/** Returns the timezone if the runtime knows it, otherwise the fallback. */
export const resolveTimezone = (timezone: string | null | undefined, fallback: string): string => {
  if (!timezone) return fallback;
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
    return timezone;
  } catch {
    return fallback;
  }
};

/** A calendar date ("2026-12-12") in the timezone, or the current moment there. */
export const anchorDate = (timezone: string, date?: string): TZDate => {
  if (!date) return TZDate.tz(timezone);
  const [year, month, day] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day, timezone);
};

const startOfPeriod = (date: TZDate, period: Period): TZDate => {
  switch (period) {
    case 'day':
      return startOfDay(date);
    case 'week':
      return startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });
    case 'month':
      return startOfMonth(date);
    case 'year':
      return startOfYear(date);
  }
};

const addPeriods = (date: TZDate, period: Period, amount: number): TZDate => {
  switch (period) {
    case 'day':
      return addDays(date, amount);
    case 'week':
      return addWeeks(date, amount);
    case 'month':
      return addMonths(date, amount);
    case 'year':
      return addYears(date, amount);
  }
};

const toRange = (start: TZDate, period: Period): DateRange => ({
  from: new Date(start.getTime()),
  to: new Date(addPeriods(start, period, 1).getTime()),
});

/** The day, week, month or year containing `anchor`, in the anchor's timezone. */
export const periodRange = (anchor: TZDate, period: Period): DateRange =>
  toRange(startOfPeriod(anchor, period), period);

/** The period just before the one containing `anchor`. */
export const previousPeriodRange = (anchor: TZDate, period: Period): DateRange =>
  toRange(addPeriods(startOfPeriod(anchor, period), period, -1), period);

/** `count` consecutive periods, oldest first, ending with the one containing `anchor`. */
export const periodBuckets = (anchor: TZDate, period: Period, count: number): DateRange[] => {
  const last = startOfPeriod(anchor, period);
  return Array.from({ length: count }, (_, index) =>
    toRange(addPeriods(last, period, index - (count - 1)), period),
  );
};

/** The user's local calendar date, as the UTC midnight Prisma stores for a date column. */
export const localDay = (now: TZDate): Date =>
  new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
