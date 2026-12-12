import { TZDate } from '@date-fns/tz';
import { differenceInCalendarDays, format } from 'date-fns';

/**
 * Dates are ISO strings from the API and are always shown in the user's timezone
 * (from their settings), never the browser's.
 */

/** UTC ISO string ("...Z") of any date, including a TZDate (whose own toISOString keeps the offset). */
export const toUtcIso = (date: Date): string => new Date(date.getTime()).toISOString();

/** "2026-12-12": the calendar date of a moment in the timezone. */
export const toDateInput = (moment: Date | string, timezone: string): string =>
  format(new TZDate(new Date(moment).getTime(), timezone), 'yyyy-MM-dd');

/**
 * The moment to store for a date picked in a form: right now if it is today,
 * otherwise midday that day (so it never slips into a neighbouring day).
 */
export const fromDateInput = (date: string, timezone: string, now: Date = new Date()): string => {
  if (date === toDateInput(now, timezone)) return now.toISOString();
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number);
  return toUtcIso(new TZDate(year, month - 1, day, 12, 0, 0, timezone));
};

/** "Today", "Yesterday", "Mon 8 Dec", or "8 Dec 2025" for other years. */
export const formatDay = (moment: string, timezone: string, now: Date = new Date()): string => {
  const date = new TZDate(new Date(moment).getTime(), timezone);
  const today = new TZDate(now.getTime(), timezone);
  const days = differenceInCalendarDays(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return format(date, 'EEE d MMM');
  return format(date, date.getFullYear() === today.getFullYear() ? 'd MMM' : 'd MMM yyyy');
};

/** "Dec" or "Dec 2025": a short label for a chart bucket that starts at `moment`. */
export const formatBucket = (
  moment: string,
  interval: 'day' | 'week' | 'month' | 'year',
  timezone: string,
): string => {
  const date = new TZDate(new Date(moment).getTime(), timezone);
  if (interval === 'year') return format(date, 'yyyy');
  if (interval === 'month') return format(date, 'MMM');
  return format(date, 'd MMM');
};

/** Longer label for tooltips: "December 2026", "Week of 8 Dec". */
export const formatBucketLong = (
  moment: string,
  interval: 'day' | 'week' | 'month' | 'year',
  timezone: string,
): string => {
  const date = new TZDate(new Date(moment).getTime(), timezone);
  if (interval === 'year') return format(date, 'yyyy');
  if (interval === 'month') return format(date, 'MMMM yyyy');
  if (interval === 'week') return `Week of ${format(date, 'd MMM')}`;
  return format(date, 'EEE d MMM');
};

/** A calendar date ("2027-01-05") as "5 Jan", or "5 Jan 2028" outside the current year. */
export const formatCalendarDate = (date: string, timezone: string, now: Date = new Date()): string => {
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number);
  const thisYear = new TZDate(now.getTime(), timezone).getFullYear();
  const value = new Date(year, month - 1, day);
  return format(value, year === thisYear ? 'd MMM' : 'd MMM yyyy');
};

/** A calendar date as "Jun 2027". */
export const formatCalendarMonth = (date: string): string => {
  const [year = 1970, month = 1] = date.split('-').map(Number);
  return format(new Date(year, month - 1, 1), 'MMM yyyy');
};
