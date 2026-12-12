import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';

export const categoryKeys = { all: ['categories'] as const };

export const categoriesQueryOptions = queryOptions({
  queryKey: categoryKeys.all,
  queryFn: async () => (await unwrap(api.GET('/categories'))).data,
  staleTime: 5 * 60 * 1000,
});
