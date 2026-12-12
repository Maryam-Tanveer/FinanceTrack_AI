import type { CashflowPoint } from '@/components/charts/CashflowChart';
import type { Schemas } from '@/lib/api-types';
import { formatBucket, formatBucketLong } from '@/lib/dates';
import type { Period } from '@/features/stats/queries';

export const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const satisfies readonly { value: Period; label: string }[];

export type DashboardPeriod = (typeof PERIOD_OPTIONS)[number]['value'];

const PREVIOUS: Record<Period, string> = {
  day: 'yesterday',
  week: 'last week',
  month: 'last month',
  year: 'last year',
};
const CURRENT: Record<Period, string> = {
  day: 'today',
  week: 'this week',
  month: 'this month',
  year: 'this year',
};

export const previousPeriodLabel = (period: Period): string => PREVIOUS[period];
export const currentPeriodLabel = (period: Period): string => CURRENT[period];

/** How far back the cash-flow chart looks for each period choice. */
export const TREND_FOR_PERIOD: Record<DashboardPeriod, { interval: Period; count: number }> = {
  week: { interval: 'week', count: 8 },
  month: { interval: 'month', count: 6 },
  year: { interval: 'year', count: 4 },
};

export const toCashflowPoints = (trend: Schemas['CashflowTrend']['data']): CashflowPoint[] =>
  trend.buckets.map((bucket) => ({
    label: formatBucket(bucket.from, trend.interval, trend.timezone),
    longLabel: formatBucketLong(bucket.from, trend.interval, trend.timezone),
    income: bucket.income,
    expense: bucket.expense,
  }));

export const hasActivity = (points: CashflowPoint[]): boolean =>
  points.some((point) => point.income > 0 || point.expense > 0);

export type CategoryShare = Schemas['CategoryShare'];

/** The biggest categories, with the rest folded into one "Other" row (at most `max` rows). */
export const topCategories = (shares: CategoryShare[], max = 5): CategoryShare[] => {
  const sorted = [...shares].sort((a, b) => b.amount - a.amount);
  if (sorted.length <= max) return sorted;
  const kept = sorted.slice(0, max - 1);
  const rest = sorted.slice(max - 1);
  return [
    ...kept,
    {
      categoryId: null,
      name: 'Everything else',
      icon: 'circle',
      amount: rest.reduce((sum, share) => sum + share.amount, 0),
      count: rest.reduce((sum, share) => sum + share.count, 0),
      share: rest.reduce((sum, share) => sum + share.share, 0),
    },
  ];
};
