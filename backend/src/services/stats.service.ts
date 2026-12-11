import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from '../config/constants';
import type { Db } from '../lib/prisma';
import { listCategories } from '../models/category.model';
import { listCashflowPoints, sumCashflow, sumCashflowByCategory } from '../models/stats.model';
import { findUserSettings } from '../models/user-settings.model';
import {
  anchorDate,
  type DateRange,
  type Period,
  periodBuckets,
  periodRange,
  previousPeriodRange,
  resolveTimezone,
} from '../utils/date.util';
import {
  bucketCashflow,
  type CashflowTotals,
  type CategoryShare,
  categoryShares,
  relativeChange,
  savingsRate,
  summarizeCashflow,
} from '../utils/stats.util';

interface StatsQuery {
  /** Calendar date (YYYY-MM-DD) inside the wanted period; defaults to today in the user's timezone. */
  date?: string;
  /** Defaults to the user's currency. */
  currency?: string;
}

interface StatsContext {
  timezone: string;
  currency: string;
}

const statsContext = async (db: Db, userId: string, query: StatsQuery): Promise<StatsContext> => {
  const settings = await findUserSettings(db, userId);
  return {
    timezone: resolveTimezone(settings?.timezone, DEFAULT_TIMEZONE),
    currency: query.currency ?? settings?.currency ?? DEFAULT_CURRENCY,
  };
};

export interface CashflowSummary extends StatsContext, DateRange, CashflowTotals {
  period: Period;
  savingsRate: number | null;
  previous: DateRange & CashflowTotals;
  /** Relative change against the previous period (0.25 = +25%); null when that total was 0. */
  change: { income: number | null; expense: number | null };
  categories: { expense: CategoryShare[]; income: CategoryShare[] };
}

/** Income, spending and category breakdown for one period, compared with the period before. */
export const getCashflowSummary = async (
  db: Db,
  userId: string,
  { period, ...query }: StatsQuery & { period: Period },
): Promise<CashflowSummary> => {
  const context = await statsContext(db, userId, query);
  const anchor = anchorDate(context.timezone, query.date);
  const range = periodRange(anchor, period);
  const previousRange = previousPeriodRange(anchor, period);

  const [current, previous, byCategory, categories] = await Promise.all([
    sumCashflow(db, userId, { ...range, currency: context.currency }),
    sumCashflow(db, userId, { ...previousRange, currency: context.currency }),
    sumCashflowByCategory(db, userId, { ...range, currency: context.currency }),
    listCategories(db, userId, { includeArchived: true }),
  ]);

  const totals = summarizeCashflow(current);
  const previousTotals = summarizeCashflow(previous);
  const categoryMap = new Map(categories.map((category) => [category.id, category]));

  return {
    ...context,
    ...range,
    ...totals,
    period,
    savingsRate: savingsRate(totals),
    previous: { ...previousRange, ...previousTotals },
    change: {
      income: relativeChange(totals.income, previousTotals.income),
      expense: relativeChange(totals.expense, previousTotals.expense),
    },
    categories: {
      expense: categoryShares(byCategory, 'EXPENSE', categoryMap),
      income: categoryShares(byCategory, 'INCOME', categoryMap),
    },
  };
};

export interface CashflowTrend extends StatsContext {
  interval: Period;
  buckets: (DateRange & CashflowTotals)[];
}

/** Income and spending per day, week, month or year, oldest first, ending with the current one. */
export const getCashflowTrend = async (
  db: Db,
  userId: string,
  { interval, count, ...query }: StatsQuery & { interval: Period; count: number },
): Promise<CashflowTrend> => {
  const context = await statsContext(db, userId, query);
  const ranges = periodBuckets(anchorDate(context.timezone, query.date), interval, count);
  const points = await listCashflowPoints(db, userId, {
    from: ranges[0].from,
    to: ranges[ranges.length - 1].to,
    currency: context.currency,
  });
  return { ...context, interval, buckets: bucketCashflow(ranges, points) };
};
