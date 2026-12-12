import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const billKeys = {
  all: ['bills'] as const,
  list: () => [...billKeys.all, 'list'] as const,
};

/** Every bill, paused ones included, soonest due first. */
export const billsQueryOptions = queryOptions({
  queryKey: billKeys.list(),
  queryFn: () => unwrap(api.GET('/bills', { params: { query: { includeInactive: 'true' } } })),
});
