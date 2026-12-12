import { TZDate } from '@date-fns/tz';
import type { TransactionType } from '../types/domain.types';

/** An imported row's moment: noon on its date in the user's timezone, so it never slips a day. */
export const importMoment = (date: string, timezone: string): Date => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(new TZDate(year, month - 1, day, 12, 0, 0, timezone).getTime());
};

/** The calendar date of a moment in the user's timezone, as YYYY-MM-DD. */
export const dayIn = (moment: Date, timezone: string): string => {
  const local = new TZDate(moment.getTime(), timezone);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`;
};

export interface DuplicateCandidate {
  type: TransactionType;
  amount: number;
  /** YYYY-MM-DD in the user's timezone. */
  date: string;
}

const keyOf = ({ type, amount, date }: DuplicateCandidate) => `${type}|${amount}|${date}`;

/**
 * Marks rows that already exist in the account: same type, amount and day. Each existing
 * transaction matches at most one row, so two real Rs 500 coffees on one day stay apart
 * when only one was recorded before.
 */
export const markDuplicates = (
  rows: readonly DuplicateCandidate[],
  existing: readonly DuplicateCandidate[],
): boolean[] => {
  const remaining = existing.reduce(
    (counts, item) => counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1),
    new Map<string, number>(),
  );
  return rows.map((row) => {
    const left = remaining.get(keyOf(row)) ?? 0;
    if (left === 0) return false;
    remaining.set(keyOf(row), left - 1);
    return true;
  });
};

/** The [from, to) moments that cover every row's day, with a day of slack each side for timezones. */
export const importWindow = (dates: readonly string[], timezone: string): { from: Date; to: Date } => {
  const sorted = [...dates].sort();
  const day = 24 * 60 * 60 * 1000;
  return {
    from: new Date(importMoment(sorted[0] ?? '1970-01-01', timezone).getTime() - 2 * day),
    to: new Date(importMoment(sorted.at(-1) ?? '1970-01-01', timezone).getTime() + 2 * day),
  };
};
