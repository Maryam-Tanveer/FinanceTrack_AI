import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const accountKeys = {
  all: ['accounts'] as const,
  list: (includeArchived: boolean) => [...accountKeys.all, 'list', { includeArchived }] as const,
};

export const accountsQueryOptions = (includeArchived = false) =>
  queryOptions({
    queryKey: accountKeys.list(includeArchived),
    queryFn: () =>
      unwrap(
        api.GET('/accounts', { params: { query: { includeArchived: includeArchived ? 'true' : 'false' } } }),
      ),
  });
