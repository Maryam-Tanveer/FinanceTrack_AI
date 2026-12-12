import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { statsKeys } from '@/features/stats/queries';
import { api, unwrap } from '@/lib/api';
import type { Schemas } from '@/lib/api-types';
import { accountKeys, accountsQueryOptions } from './queries';

export const useAccounts = (includeArchived = false) => useQuery(accountsQueryOptions(includeArchived));

/** Balances feed the dashboard too. */
const invalidate = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: accountKeys.all }),
    queryClient.invalidateQueries({ queryKey: statsKeys.all }),
  ]);

export const useCreateAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['CreateAccount']) =>
      (await unwrap(api.POST('/accounts', { body }))).data,
    onSettled: () => invalidate(queryClient),
  });
};

export const useUpdateAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Schemas['UpdateAccount'] }) =>
      (await unwrap(api.PATCH('/accounts/{id}', { params: { path: { id } }, body }))).data,
    onSettled: () => invalidate(queryClient),
  });
};

export const useDeleteAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/accounts/{id}', { params: { path: { id } } })),
    onSettled: () => invalidate(queryClient),
  });
};
