import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export type Period = 'day' | 'week' | 'month' | 'year';

export const statsKeys = {
  all: ['stats'] as const,
  summary: (period: Period) => [...statsKeys.all, 'summary', period] as const,
  trend: (interval: Period, count: number) => [...statsKeys.all, 'trend', interval, count] as const,
};

export const summaryQueryOptions = (period: Period) =>
  queryOptions({
    queryKey: statsKeys.summary(period),
    queryFn: async () => (await unwrap(api.GET('/stats/summary', { params: { query: { period } } }))).data,
  });

export const trendQueryOptions = (interval: Period, count: number) =>
  queryOptions({
    queryKey: statsKeys.trend(interval, count),
    queryFn: async () =>
      (await unwrap(api.GET('/stats/trend', { params: { query: { interval, count } } }))).data,
  });
