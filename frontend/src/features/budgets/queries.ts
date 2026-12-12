import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import { monthParam } from './lib';

export const budgetKeys = {
  all: ['budgets'] as const,
  month: (month: string) => [...budgetKeys.all, 'month', month] as const,
};

/** Budgets with spending for `month` ("2026-12"). */
export const budgetsQueryOptions = (month: string) =>
  queryOptions({
    queryKey: budgetKeys.month(month),
    queryFn: () => unwrap(api.GET('/budgets', { params: { query: { date: monthParam(month) } } })),
  });
