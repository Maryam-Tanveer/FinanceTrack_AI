import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { categoriesQueryOptions, categoryKeys } from './queries';

export const useCategories = () => useQuery(categoriesQueryOptions);

/** Every category, archived ones too (Settings → Categories). */
export const useAllCategories = () =>
  useQuery({
    queryKey: [...categoryKeys.all, 'with-archived'],
    queryFn: async () =>
      (await unwrap(api.GET('/categories', { params: { query: { includeArchived: 'true' } } }))).data,
  });

const useInvalidateCategories = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: categoryKeys.all });
};

export const useCreateCategory = () => {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: async (body: Schemas['CreateCategory']) =>
      (await unwrap(api.POST('/categories', { body }))).data,
    onSuccess: invalidate,
  });
};

export const useUpdateCategory = () => {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: async ({ id, ...body }: Schemas['UpdateCategory'] & { id: string }) =>
      (await unwrap(api.PATCH('/categories/{id}', { params: { path: { id } }, body }))).data,
    onSuccess: invalidate,
  });
};

export const useDeleteCategory = () => {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: async (id: string) => {
      await unwrap(api.DELETE('/categories/{id}', { params: { path: { id } } }));
    },
    onSuccess: invalidate,
  });
};
