import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const personKeys = {
  all: ['persons'] as const,
  list: () => [...personKeys.all, 'list'] as const,
  detail: (id: string) => [...personKeys.all, 'detail', id] as const,
};

/** Everyone, archived people included (their old entries still need a name), with debt totals. */
export const personsQueryOptions = queryOptions({
  queryKey: personKeys.list(),
  queryFn: () => unwrap(api.GET('/persons', { params: { query: { includeArchived: 'true' } } })),
});

export const personQueryOptions = (id: string) =>
  queryOptions({
    queryKey: personKeys.detail(id),
    queryFn: async () => (await unwrap(api.GET('/persons/{id}', { params: { path: { id } } }))).data,
  });
