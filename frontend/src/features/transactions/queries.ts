import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { paths } from '@/lib/api-schema';

export type TransactionFilters = Omit<
  NonNullable<paths['/transactions']['get']['parameters']['query']>,
  'cursor' | 'limit'
>;

export const transactionKeys = {
  all: ['transactions'] as const,
  list: (filters: TransactionFilters) => [...transactionKeys.all, 'list', filters] as const,
  recent: (limit: number) => [...transactionKeys.all, 'recent', limit] as const,
};

const PAGE_SIZE = 50;

export const transactionsInfiniteOptions = (filters: TransactionFilters) =>
  infiniteQueryOptions({
    queryKey: transactionKeys.list(filters),
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/transactions', {
          params: { query: { ...filters, limit: PAGE_SIZE, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // Changing a filter keeps the current rows on screen until the new ones arrive.
    placeholderData: keepPreviousData,
  });

export const recentTransactionsOptions = (limit: number) =>
  queryOptions({
    queryKey: transactionKeys.recent(limit),
    queryFn: async () => (await unwrap(api.GET('/transactions', { params: { query: { limit } } }))).data,
  });
