import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const goalKeys = {
  all: ['goals'] as const,
  list: () => [...goalKeys.all, 'list'] as const,
};

/** Every goal, archived ones included (the screen shows them apart). */
export const goalsQueryOptions = queryOptions({
  queryKey: goalKeys.list(),
  queryFn: async () =>
    (await unwrap(api.GET('/goals', { params: { query: { includeArchived: 'true' } } }))).data,
});
