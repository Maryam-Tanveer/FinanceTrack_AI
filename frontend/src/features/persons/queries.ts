import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const personKeys = {
  all: ['persons'] as const,
  list: () => [...personKeys.all, 'list'] as const,
};

export const personsQueryOptions = queryOptions({
  queryKey: personKeys.list(),
  queryFn: async () =>
    (await unwrap(api.GET('/persons', { params: { query: { includeArchived: 'false' } } }))).data,
});
